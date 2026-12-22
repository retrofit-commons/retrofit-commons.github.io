/** A guide's Markdown without the JSON front matter that says what it applies to. */
export function withoutFrontMatter(source: string): string {
  return source.replace(/^---json\r?\n[\s\S]*?\r?\n---\r?\n/, "")
}

const external = /^([a-z][a-z0-9+.-]*:|\/\/)/i
const base = "https://site.invalid"

/**
 * Where a link written in Markdown leads on the site: relative to the address of the page holding it, without ".md", and a README or index at its folder.
 * An external address or a bare fragment is returned as it is.
 */
export function siteLink(href: string, from: string): { href: string; path?: string } {
  if (external.test(href) || href.startsWith("#")) return { href }
  const url = new URL(href, `${base}${from}`)
  const path = url.pathname.replace(/\.md$/, "").replace(/\/(README|index)$/, "/").replace(/(.)\/$/, "$1")

  return { href: `${path}${url.search}${url.hash}`, path }
}

/** As much of a Markdown syntax tree as marking alerts needs. */
interface Tree {
  type: string
  value?: string
  children?: Tree[]
  data?: object | undefined
}

/** The property of a quotation that says which alert it is. */
export const alertProperty = "data-alert"

const marker = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/

/** The node with any alert marker in it or under it taken off and recorded. */
function marked(node: Tree): Tree {
  const children = node.children?.map((child) => marked(child))
  const [paragraph, ...after] = node.type === "blockquote" ? (children ?? []) : []
  const [first, ...rest] = paragraph?.children ?? []
  const found = first?.type === "text" ? marker.exec(first.value ?? "") : null
  if (paragraph === undefined || first === undefined || found === null) return children === undefined ? node : { ...node, children }
  const text = { ...first, value: (first.value ?? "").slice(found[0].length) }

  return { ...node, data: { hProperties: { [alertProperty]: (found[1] ?? "").toLowerCase() } }, children: [{ ...paragraph, children: [text, ...rest] }, ...after] }
}

/** A remark plugin: a quotation that starts with a GitHub alert marker such as "[!WARNING]" loses it and says which it is in `data-alert`. */
export function remarkAlerts(): (tree: Tree) => Tree {
  return marked
}
