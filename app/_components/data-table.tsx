"use client"

import { Checkbox, Group, NativeSelect, Pagination, Table, Text, TextInput, UnstyledButton, VisuallyHidden } from "@mantine/core"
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
import { correctionUrl } from "../../src/github.ts"
import { type Cell, rowRecord, type Table as TableData } from "../../src/table.ts"
import { RowActions } from "./contribute.tsx"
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
  /** Whether rows are gathered by where they fit. */
  grouped: boolean
}

const untouched: State = { sorting: [], filters: [], pagination: { pageIndex: 0, pageSize }, grouped: false }

/** The column whose values long lists can be gathered by. */
const conditions = "fits"

/** The column naming each record, which is narrowed by typing part of a name. */
const named = "record"

/** A list this long is offered grouping: a shorter one is read at a glance. */
const longList = 10

function Shown({ cell }: Readonly<{ cell: Cell }>): ReactNode {
  if (cell.shown !== undefined) return <Phrase parts={cell.shown} />
  if (cell.listed === undefined) return cell.values.join(", ")

  return <LinkList links={cell.listed} size="sm" />
}

function Improve({ record, says }: Readonly<{ record: ReturnType<typeof rowRecord>; says: string }>): ReactNode {
  return record === undefined ? null : <RowActions name={record.name} correction={correctionUrl(record.name, record.path, record.files, says)} file={record.files[0]} />
}

/** A table sorted and filtered from its column headings. The choices are kept in the page address, each name after `prefix`. */
export function DataTable({ table: data, prefix = "", empty = "Nothing recorded yet." }: Readonly<{ table: TableData; prefix?: string; empty?: string }>): ReactNode {
  const { columns, rows } = data
  const [state, setState] = useState(untouched)
  // Row links are long, so they are added in the browser and the built page does not carry one for every row.
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  // The address is read after mounting so that the built page and the first render agree.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const sort = query.get(`${prefix}sort`)
    setState({
      filters: columns.flatMap(({ id }) => {
        const value = id === named ? null : query.get(`${prefix}${id}`)

        return value === null ? [] : [{ id, value }]
      }),
      sorting: sort === null ? [] : [{ id: sort.replace(/^-/, ""), desc: sort.startsWith("-") }],
      pagination: { pageIndex: Math.max(Number(query.get(`${prefix}page`) ?? 1) - 1, 0) || 0, pageSize },
      grouped: query.get(`${prefix}by`) === conditions,
    })
  }, [columns, prefix])

  const change = (next: State): void => {
    setState(next)
    const url = new URL(window.location.href)
    for (const name of [...columns.map(({ id }) => id), "sort", "page", "by"]) url.searchParams.delete(`${prefix}${name}`)
    // A typed name stays out of the address, which holds only choices and never free text.
    for (const { id, value } of next.filters) if (id !== named) url.searchParams.set(`${prefix}${id}`, String(value))
    const [sorted] = next.sorting
    if (sorted !== undefined) url.searchParams.set(`${prefix}sort`, `${sorted.desc ? "-" : ""}${sorted.id}`)
    if (next.pagination.pageIndex > 0) url.searchParams.set(`${prefix}page`, String(next.pagination.pageIndex + 1))
    if (next.grouped) url.searchParams.set(`${prefix}by`, conditions)
    window.history.replaceState(window.history.state, "", url)
  }

  const definitions = useMemo(
    () =>
      columns.map((column, index): ColumnDef<typeof features, Cell[]> => ({
        id: column.id,
        accessorFn: (row) => row[index]?.values.join(", ") ?? "",
        sortFn: "alphanumeric",
        filterFn: (row: { original: Cell[] }, _: string, chosen: unknown) => {
          const values = row.original[index]?.values ?? []

          return column.id === named ? values.join(", ").toLowerCase().includes(String(chosen).toLowerCase()) : hasValue(values, String(chosen))
        },
      })),
    [columns],
  )
  const facets = useMemo(() => columns.map((column, index) => (column.filter ? facetValues(rows, (row) => row[index]?.values ?? []) : [])), [columns, rows])

  const at = columns.findIndex(({ id }) => id === conditions)
  // An address may ask for grouping on a table whose narrowed rows have no column to group by.
  const grouped = state.grouped && at !== -1

  const table = useTable<typeof features, Cell[]>({
    features,
    data: rows,
    columns: definitions,
    // A page number from the address must outlast the rows being worked out.
    autoResetPageIndex: false,
    state: { sorting: grouped ? [{ id: conditions, desc: false }, ...state.sorting.filter(({ id }) => id !== conditions)] : state.sorting, columnFilters: state.filters, pagination: state.pagination },
    onSortingChange: (updater) => { change({ ...state, sorting: apply(updater, state.sorting), pagination: untouched.pagination }) },
    onColumnFiltersChange: (updater) => { change({ ...state, filters: apply(updater, state.filters), pagination: untouched.pagination }) },
    onPaginationChange: (updater) => { change({ ...state, pagination: apply(updater, state.pagination) }) },
  })

  if (rows.length === 0) return <Text>{empty}</Text>
  const shown = table.getRowModel().rows
  const matching = table.getPrePaginatedRowModel().rows.length
  const pages = table.getPageCount()
  const groupable = at !== -1 && rows.length > longList
  // Each run of rows that fit in one place is a group of its own, under that place.
  const gathered = (): { key: string; title: string | undefined; members: typeof shown }[] => {
    if (!grouped) return [{ key: "all", title: undefined, members: shown }]
    const groups: { key: string; title: string; members: typeof shown }[] = []
    for (const row of shown) {
      const place = row.original[at]?.values.join(", ") ?? ""
      const title = place === "" ? "No place given" : place
      const last = groups.at(-1)
      if (last?.title === title) last.members.push(row)
      else groups.push({ key: row.id, title, members: [row] })
    }

    return groups
  }

  return (
    <>
      {groupable ? <Checkbox size="sm" mb="xs" label="Group by where it fits" checked={state.grouped} onChange={(event) => { change({ ...state, grouped: event.currentTarget.checked, pagination: untouched.pagination }) }} /> : null}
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
                  <Table.Th key={column.id} aria-label={column.label} aria-sort={sorted === false ? "none" : `${sorted}ending`}>
                    <UnstyledButton fz="sm" fw={700} mih={24} onClick={model?.getToggleSortingHandler()}>
                      <Group gap={6} wrap="nowrap">
                        {column.label}
                        <Arrow size={14} aria-hidden="true" color={sorted === false ? "var(--mantine-color-dimmed)" : "var(--mantine-color-anchor)"} />
                      </Group>
                    </UnstyledButton>
                    {column.id === named && (rows.length > longList || chosen !== "") ? (
                      <TextInput size="xs" mt={4} miw="8rem" aria-label={`Filter by ${column.label}`} placeholder="Name contains" value={chosen} onChange={(event) => model?.setFilterValue(event.target.value === "" ? undefined : event.target.value)} />
                    ) : null}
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
              {/* Positioned, so that the hidden text stays inside the scrolling table and does not widen the page. */}
              <Table.Th pos="relative">
                <VisuallyHidden>Improve</VisuallyHidden>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          {shown.length === 0 ? (
            <Table.Tbody>
              <Table.Tr>
                <Table.Td colSpan={columns.length + 1}>Nothing matches these filters.</Table.Td>
              </Table.Tr>
            </Table.Tbody>
          ) : (
            gathered().map(({ key, title, members }) => (
              <Table.Tbody key={key}>
                {title === undefined ? null : (
                  <Table.Tr>
                    <Table.Th scope="rowgroup" colSpan={columns.length + 1}>{title}</Table.Th>
                  </Table.Tr>
                )}
                {members.map((row) => (
                  <Table.Tr key={row.id}>
                    {row.original.map((cell, index) =>
                      index === 0 ? (
                        <Table.Th key={columns[index]?.id} scope="row" fw={400}>
                          <Shown cell={cell} />
                        </Table.Th>
                      ) : (
                        <Table.Td key={columns[index]?.id}>
                          <Shown cell={cell} />
                        </Table.Td>
                      ),
                    )}
                    <Table.Td>
                      {mounted ? <Improve record={rowRecord(data, row.index)} says={row.original.map((cell, index) => `${columns[index]?.label ?? ""}: ${cell.values.join(", ")}`).join("\n")} /> : null}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            ))
          )}
        </Table>
      </Table.ScrollContainer>
      <Group mt="sm">
        {pages > 1 ? (
          <Pagination
            size="sm"
            total={pages}
            value={state.pagination.pageIndex + 1}
            onChange={(page) => { table.setPageIndex(page - 1) }}
            getControlProps={(control) => ({ "aria-label": `${control.charAt(0).toUpperCase()}${control.slice(1)} page` })}
          />
        ) : null}
        {/* Always on the page, so that a screen reader hears the count change as filters do. */}
        <Text size="sm" role="status">
          {pages > 1 ? `Page ${String(state.pagination.pageIndex + 1)} of ${String(pages)}, ` : ""}
          {matching} {matching === 1 ? "row" : "rows"}
        </Text>
      </Group>
    </>
  )
}
