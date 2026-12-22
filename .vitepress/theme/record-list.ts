import { defineComponent, h, type VNode } from "vue"
import { data, type Site } from "../../site.data.ts"
import DataTable, { type Column } from "./data-table.ts"
import Phrase from "./phrase.ts"

type Entry = Site["items"][number]

const words = (parts: Entry["only"]): string => parts.map((part) => (typeof part === "string" ? part : part.text)).join("")

const fixed: Column<Entry>[] = [
  { id: "record", label: "Record", value: (row) => row.record.text, cell: (row) => h("a", { href: row.record.link }, row.record.text) },
  { id: "type", label: "Type", value: (row) => row.type, filter: true },
  { id: "group", label: "Maker", value: (row) => row.group, filter: true },
  { id: "involves", label: "About", value: (row) => row.involves.map(({ text }) => text), filter: true },
  { id: "only", label: "Only", value: (row) => words(row.only), cell: (row) => h(Phrase, { parts: row.only }), filter: true },
]

/** Every record of one type, sorted and filtered from the column headings. */
export const RecordList = defineComponent<{ records: "items" | "claims" | "issues" | "resources" | "organisations" }>(
  (props) => (): VNode => {
    const rows = data[props.records]

    const attributes = [...new Set(rows.flatMap((row) => Object.keys(row.says)))].sort()
    const columns = [...fixed, ...attributes.map((name): Column<Entry> => ({ id: name.toLowerCase(), label: name, value: (row) => row.says[name] ?? "", filter: true }))]

    return h(DataTable<Entry>, { rows, columns: columns.filter((column) => rows.some((row) => [column.value(row)].flat().join("") !== "")), linkable: true })
  },
  { props: ["records"] },
)

/** Every page of a hand-written section. */
export const PageList = defineComponent<{ section: string }>(
  (props) => (): VNode => {
    const pages = data.sections[props.section] ?? []
    if (pages.length === 0) return h("p", "No pages yet.")

    return h("ul", pages.map(({ text, link }) => h("li", { key: link }, h("a", { href: link }, text))))
  },
  { props: ["section"] },
)
