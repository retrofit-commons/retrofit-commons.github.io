import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"
import { test } from "node:test"
import type { NavigationItem } from "./derive.ts"
import { alertProperty, remarkAlerts, siteLink, withoutFrontMatter } from "./markdown.ts"
import { childrenAt, prune } from "./navigation.ts"
import { excerptPieces, hit, search } from "./search.ts"
import { site } from "./site.ts"
import { recordTable } from "./table.ts"
import { pagesIn, writtenSections } from "./written.ts"

const tree: NavigationItem[] = [
  {
    text: "Items",
    items: [
      { text: "Car", items: [{ text: "Acme", items: [{ text: "Skiff", link: "/items/acme/skiff" }] }] },
      { text: "Motor", items: [{ text: "Bee", items: [{ text: "M1", link: "/items/bee/m1" }] }] },
    ],
  },
]

void test("a page carries only the branch that leads to it", () => {
  const [items] = prune(tree, "/items/acme/skiff/hull/long")

  assert.equal(items?.items?.[0]?.items?.[0]?.items?.[0]?.text, "Skiff")
  assert.deepEqual(items.items[1], { text: "Motor", closed: true })
  assert.deepEqual(childrenAt(tree, ["Items", "Motor", "Bee"]).map(({ text }) => text), ["M1"])
})

void test("a page carries only its own entry of a long list, and marks the rest as left out", () => {
  const many = Array.from({ length: 100 }, (_, index) => ({ text: `C${String(index)}`, link: `/items/acme/c${String(index)}` }))
  const [items] = prune([{ text: "Items", items: [{ text: "Acme", items: many }] }], "/items/acme/c42")

  assert.deepEqual(items?.items?.[0], { text: "Acme", closed: true, items: [{ text: "C42", link: "/items/acme/c42" }] })
})

void test("a Markdown link leads to the address of the page, without an extension", () => {
  assert.equal(siteLink("CONTRIBUTING.md", "/").href, "/CONTRIBUTING")
  assert.equal(siteLink("./#licences", "/CONTRIBUTING").href, "/#licences")
  assert.equal(siteLink("wiring.md", "/systems/power").href, "/systems/wiring")
  assert.equal(siteLink("systems/README.md", "/").href, "/systems")
  assert.deepEqual(siteLink("https://example.com/a.md", "/"), { href: "https://example.com/a.md" })
})

void test("front matter is not part of a guide's text", () => {
  assert.equal(withoutFrontMatter('---json\n{ "when": [] }\n---\n\n# Title\n'), "\n# Title\n")
})

void test("an alert marker is taken off a quotation and recorded on it", () => {
  const text = (value: string): object => ({ type: "text", value })
  const quoted = { type: "root", children: [{ type: "blockquote", children: [{ type: "paragraph", children: [{ type: "text", value: "[!WARNING]\nTake care" }] }] }] }

  assert.deepEqual(remarkAlerts()(quoted), { type: "root", children: [{ type: "blockquote", data: { hProperties: { [alertProperty]: "warning" } }, children: [{ type: "paragraph", children: [text("Take care")] }] }] })
})

void test("a search excerpt is text with its matches marked, never markup", () => {
  assert.deepEqual(excerptPieces("a &lt;img&gt; <mark>bus</mark>"), [{ match: false, text: "a <img> " }, { match: true, text: "bus" }])
  assert.equal(hit({ url: "/items/acme/skiff.html", excerpt: "", meta: { title: "Skiff" } }).path, "/items/acme/skiff")
})

void test("a table leaves out a column that no row fills", () => {
  const found = recordTable([{ record: { text: "A", link: "/a" }, files: [], applies: "depends", involves: [], fits: ["Long only"], says: { Result: "works" }, notStated: [] }])

  assert.deepEqual(found.columns.map(({ id }) => id), ["record", "fits", "result"])
  assert.equal(found.rows[0]?.length, found.columns.length)
})

void test("every record and hand-written page of the repository has an address", () => {
  const root = fileURLToPath(new URL("..", import.meta.url))
  const { model, routes } = site(root)

  for (const id of model.nodes.keys()) assert.ok(routes.has(`/${id}`), id)
  const written = writtenSections.flatMap((section) => [`/${section}`, ...pagesIn(root, section).map(({ link }) => link)])
  for (const path of ["/", "/CONTRIBUTING", "/licences", "/items", "/compatibility", ...written]) assert.ok(routes.has(path), path)
})

await test("a search says how many results there are, not only those it returns", async () => {
  const result = { data: async () => Promise.resolve({ meta: { title: "A" }, url: "/a.html", excerpt: "a" }) }
  const module = { debouncedSearch: async () => Promise.resolve({ results: [result, result, result] }) }
  const limit = 2
  const found = await search(module, "a", limit)

  assert.equal(found?.hits.length, limit)
  assert.equal(found.total, [result, result, result].length)
})
