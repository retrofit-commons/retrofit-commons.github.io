import { useRoute } from "vitepress"
import { defineComponent, h, type VNode } from "vue"
import { data } from "../../site.data.ts"
import type { Link, Page, Row } from "../../src/derive.ts"
import type { Source } from "../../src/definitions.ts"
import DataTable, { type Column } from "./data-table.ts"
import Phrase from "./phrase.ts"

const anchor = ({ text, link }: Link): VNode => h("a", { key: link, href: link }, text)
const list = (items: readonly (VNode | string)[]): VNode => h("ul", items.map((item) => h("li", item)))
/** A source as its title or address, with when it was read and its archived copy. */
const cited = ({ url, title, retrieved, archive }: Source): VNode =>
  h("span", { key: url }, [h("a", { href: url }, title ?? url), retrieved === undefined ? "" : `, read ${retrieved}`, ...(archive === undefined ? [] : [" (", h("a", { href: archive }, "archived"), ")"])])
const words = (parts: Row["only"]): string => parts.map((part) => (typeof part === "string" ? part : part.text)).join("")

/** A table's columns, leaving out those no row fills. */
function columns(rows: readonly Row[]): Column<Row>[] {
  const all: Column<Row>[] = [
    { id: "record", label: "Record", value: (row) => row.record.text, cell: (row) => anchor(row.record) },
    { id: "involves", label: "With", value: (row) => row.involves.map(({ text }) => text), cell: (row) => list(row.involves.map((each) => anchor(each))), filter: true },
    { id: "only", label: "Only", value: (row) => words(row.only), cell: (row) => h(Phrase, { parts: row.only }), filter: true },
    ...[...new Set(rows.flatMap((row) => Object.keys(row.says)))].sort().map((name): Column<Row> => ({ id: name.toLowerCase(), label: name, value: (row) => row.says[name] ?? "", filter: true })),
    { id: "applies", label: "Applies", value: (row) => row.applies, filter: true },
    { id: "unstated", label: "Not stated", value: (row) => row.notStated.join(", "), filter: true },
  ]

  return all.filter((column) => rows.some((row) => [column.value(row)].flat().join("") !== ""))
}

function context(page: Page): VNode[] {
  const rows: [string, VNode | string][] = [["Type", page.type], ...page.facts.map(({ label, value, disputed }): [string, VNode | string] => [
    label,
    disputed === undefined ? value : h("div", [value, list(disputed.map((each) => h("span", [`${each.value}: `, ...each.sources.map((source) => cited(source))])))]),
  ])]
  if (page.only.length > 0) rows.push(["Only", h(Phrase, { parts: page.only })])

  return [h("table", h("tbody", rows.map(([name, value]) => h("tr", { key: name }, [h("th", name), h("td", [value])]))))]
}

function rest(page: Page): (VNode | null)[] {
  return [
    page.warning === "" ? null : h("p", [h("strong", "Warning: "), page.warning]),
    page.notes === "" ? null : h("p", page.notes),
    page.url === "" ? null : h("p", h("a", { href: page.url }, page.url)),
    ...(page.checks.length === 0 ? [] : [h("h2", "Check"), list(page.checks)]),
    ...page.tables.flatMap(({ heading, rows }) => [h("h2", heading), h(DataTable<Row>, { rows, columns: columns(rows) })]),
    ...page.links.flatMap(({ heading, items }) => [h("h2", heading), list(items.map((each) => anchor(each)))]),
    ...(page.sources.length === 0 ? [] : [h("h2", "Sources"), list(page.sources.map((each) => cited(each)))]),
  ]
}

/** One record's page: what it is, then what is recorded about it. */
export default defineComponent<{ page: Page }>((props) => (): VNode => h("div", [context(props.page), rest(props.page)]), { props: ["page"] })

/** What is recorded about the guide being read, above or below its text; nothing on any other page. */
export const GuideRecord = defineComponent<{ show: "context" | "rest" }>(
  (props) => {
    const route = useRoute()

    return (): VNode | null => {
      const page = data.guides[route.path.replace(/\.html$/, "")]
      if (page === undefined) return null

      return h("div", { class: "vp-doc" }, [props.show === "context" ? context(page) : rest(page)])
    }
  },
  { props: ["show"] },
)
