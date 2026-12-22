import {
  type ColumnDef,
  columnFilteringFeature,
  type ColumnFiltersState,
  createFilteredRowModel,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  type SortingState,
  tableFeatures,
  type Updater,
  useTable,
} from "@tanstack/vue-table"
import { computed, defineComponent, h, onMounted, ref, type VNode, type VNodeChild } from "vue"
import { ArrowDown, ArrowUp, ArrowUpDown } from "@lucide/vue"
import { facetValues, hasValue, type Values } from "../../src/filter.ts"
import "./data-table.css"

export interface Column<T> {
  id: string
  label: string
  /** What the column sorts and filters by. */
  value: (row: T) => Values
  /** What the cell shows, where that is more than the value. */
  cell?: (row: T) => VNodeChild
  filter?: boolean
}

const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})

const apply = <S>(updater: Updater<S>, current: S): S => (updater instanceof Function ? updater(current) : updater)

/** A table sorted and filtered from its column headers. With `linkable`, the choices are kept in the page address. */
export default defineComponent(
  <T extends object>(props: { rows: readonly T[]; columns: readonly Column<T>[]; linkable?: boolean; empty?: string }) => {
    const sorting = ref<SortingState>([])
    const filters = ref<ColumnFiltersState>([])

    const remember = (): void => {
      if (props.linkable !== true) return
      const url = new URL(window.location.href)
      for (const { id } of props.columns) url.searchParams.delete(id)
      url.searchParams.delete("sort")
      for (const { id, value } of filters.value) url.searchParams.set(id, String(value))
      const [sorted] = sorting.value
      if (sorted !== undefined) url.searchParams.set("sort", `${sorted.desc ? "-" : ""}${sorted.id}`)
      window.history.replaceState(window.history.state, "", url)
    }

    // The address is read after mounting so that the built page and the first render agree.
    onMounted(() => {
      if (props.linkable !== true) return
      const query = new URLSearchParams(window.location.search)
      filters.value = props.columns.flatMap(({ id }) => {
        const value = query.get(id)

        return value === null ? [] : [{ id, value }]
      })
      const sort = query.get("sort")
      if (sort !== null) sorting.value = [{ id: sort.replace(/^-/, ""), desc: sort.startsWith("-") }]
    })

    const table = useTable<typeof features, T>({
      features,
      data: computed(() => [...props.rows]),
      columns: computed((): ColumnDef<typeof features, T>[] =>
        props.columns.map((column) => ({
          id: column.id,
          accessorFn: (row: T): string => [column.value(row)].flat().join(", "),
          sortFn: "alphanumeric" as const,
          filterFn: (row: { original: T }, _: string, chosen: unknown): boolean => hasValue(column.value(row.original), String(chosen)),
        })),
      ),
      state: computed(() => ({ sorting: sorting.value, columnFilters: filters.value })),
      onSortingChange: (updater: Updater<SortingState>) => {
        sorting.value = apply(updater, sorting.value)
        remember()
      },
      onColumnFiltersChange: (updater: Updater<ColumnFiltersState>) => {
        filters.value = apply(updater, filters.value)
        remember()
      },
    })

    const heading = (column: Readonly<Column<T>>): VNode => {
      const model = table.getColumn(column.id)
      const sorted = model?.getIsSorted()
      const value: unknown = filters.value.find(({ id }) => id === column.id)?.value
      const chosen = typeof value === "string" ? value : ""
      let icon = ArrowUpDown
      if (sorted === "asc") icon = ArrowUp
      if (sorted === "desc") icon = ArrowDown

      return h("th", { key: column.id, "aria-sort": sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none" }, [
        h("button", { type: "button", class: "data-table-sort", onClick: model?.getToggleSortingHandler() }, [column.label, h(icon, { size: 14, "aria-hidden": "true", class: sorted === false ? "data-table-arrow idle" : "data-table-arrow" })]),
        column.filter === true
          ? h(
              "select",
              {
                class: chosen === "" ? "data-table-filter" : "data-table-filter active",
                "aria-label": `Filter by ${column.label}`,
                value: chosen,
                onChange: (event: Event) => {
                  if (event.target instanceof HTMLSelectElement) model?.setFilterValue(event.target.value === "" ? undefined : event.target.value)
                },
              },
              [h("option", { value: "" }, "All"), ...facetValues(props.rows, column.value).map((choice) => h("option", { value: choice }, choice))],
            )
          : null,
      ])
    }

    return (): VNode => {
      if (props.rows.length === 0) return h("p", props.empty ?? "Nothing recorded yet.")
      const shown = table.getRowModel().rows

      return h("table", { class: "data-table" }, [
        h("thead", h("tr", props.columns.map((column) => heading(column)))),
        h(
          "tbody",
          shown.length === 0
            ? [h("tr", h("td", { colspan: props.columns.length }, "Nothing matches these filters."))]
            : shown.map((row) => h("tr", { key: row.id }, props.columns.map((column) => h("td", { key: column.id }, [column.cell?.(row.original) ?? [column.value(row.original)].flat().join(", ")])))),
        ),
      ])
    }
  },
  { props: ["rows", "columns", "linkable", "empty"] },
)
