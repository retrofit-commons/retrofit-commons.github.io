import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type Entry, listing, navigation, type NavigationItem, type Page, pageHeading, pageModel } from "./derive.ts"
import { headlines } from "./headline.ts"
import { jsonSchemas } from "./json-schema.ts"
import { siteLink, withoutFrontMatter } from "./markdown.ts"
import { loadModel, type Model, type Node } from "./model.ts"
import { siteDescription, siteName, type SocialPage } from "./social.ts"
import { pagesIn, writtenSections } from "./written.ts"

/** A hand-written Markdown page, and the file it is edited as. */
export interface Written {
  file: string
  markdown: string
}

export type Content =
  | { type: "record"; id: string }
  | { type: "guide"; id: string; written: Written }
  | { type: "written"; written: Written; records?: Node["type"]; section?: string }
  | { type: "licences"; texts: { name: string; text: string }[] }

/** A page, with the form of its title, short enough to show whole, that search results and link previews use. */
export type Route = SocialPage & { content: Content; headline: string }

export interface Site {
  model: Model
  /** Every page, by its address. */
  routes: Map<string, Route>
  navigation: NavigationItem[]
}

/** The root pages that list every record of one type, by address. */
const lists: Readonly<Record<string, Node["type"]>> = { "/items": "item", "/compatibility": "claim", "/issues": "issue", "/resources": "resource", "/organisations": "organisation" }

const licences = ["CC-BY-SA-4.0", "CERN-OHL-W-2.0", "MIT"]

function read(root: string, file: string): Written {
  return { file, markdown: withoutFrontMatter(readFileSync(join(root, file), "utf8")) }
}

function heading({ file, markdown }: Readonly<Written>): string {
  const title = /^# (.+)$/m.exec(markdown)?.[1]
  if (title === undefined) throw new Error(`${file}: needs a "# " heading`)

  return title
}

/** The sidebar: records by category and maker, then the hand-written sections. */
function sidebar(root: string, model: Model): NavigationItem[] {
  const written = writtenSections.map((section) => ({ text: section.charAt(0).toUpperCase() + section.slice(1), items: pagesIn(root, section) }))

  return [{ text: "Items", items: navigation(model) }, ...written].filter((group) => group.items.length > 0)
}

function routes(root: string, model: Model): Map<string, Route> {
  const found = new Map<string, Route>()
  const add = (path: string, content: Content, title: string, description: string): void => {
    if (found.has(path)) throw new Error(`two pages have the address ${path}`)
    found.set(path, { path, content, title, description, headline: title })
  }
  const page = (path: string, file: string, extra: Readonly<{ records?: Node["type"]; section?: string }> = {}): void => {
    const written = read(root, file)
    add(path, { type: "written", written, ...extra }, path === "/" ? siteName : heading(written), siteDescription)
  }

  page("/", "README.md")
  page("/CONTRIBUTING", "CONTRIBUTING.md")
  for (const [path, records] of Object.entries(lists)) page(path, `${path.slice(1)}.md`, { records })
  for (const section of writtenSections) {
    page(`/${section}`, `${section}/README.md`, { section })
    for (const { link } of pagesIn(root, section)) {
      const file = `${link.slice(1)}.md`
      page(link, existsSync(join(root, file)) ? file : `${link.slice(1)}/README.md`)
    }
  }
  add("/licences", { type: "licences", texts: licences.map((name) => ({ name, text: readFileSync(join(root, "LICENSES", `${name}.txt`), "utf8") })) }, "Licences", "The licences of this site's text, data, hardware designs and code")

  for (const id of model.nodes.keys()) {
    const { title, type } = pageHeading(model, id)
    const file = model.documents.get(id)
    const content: Content = file === undefined ? { type: "record", id } : { type: "guide", id, written: read(root, file) }
    // A configuration is described by what tells it from its siblings, which its long title may lose in search results.
    const parts = model.nodes.get(id)?.type === "configuration" ? pageModel(model, id).facts.filter(({ label }) => ["Gearbox", "Engine", "Variant"].includes(label)) : []
    const description = parts.length === 0 ? type : [...parts].reverse().map(({ label, value }) => `${label}: ${value}`).join(". ")
    add(`/${id}`, content, title, description)
    const added = found.get(`/${id}`)
    if (added !== undefined && parts.length > 0) added.titleSaysAll = true
  }

  // Which way a long title is shortened depends on every other title, so it is settled once all the pages are known.
  const short = headlines([...found.values()].map(({ title }) => title))
  for (const route of found.values()) route.headline = short.get(route.title) ?? route.title

  return found
}

const sites = new Map<string, Site>()

/** Reads the repository at `root` once in each process, however many pages it renders. */
export function site(root: string = process.cwd()): Site {
  let found = sites.get(root)
  if (found === undefined) {
    const model = loadModel(root)
    found = { model, routes: routes(root, model), navigation: sidebar(root, model) }
    sites.set(root, found)
  }

  return found
}

export function recordPage(id: string): Page {
  return pageModel(site().model, id)
}

export function entries(type: Node["type"]): Entry[] {
  return listing(site().model, type)
}

let published: Map<string, object> | undefined

export function schemas(): Map<string, object> {
  published ??= jsonSchemas(site().model)

  return published
}

/** The address a link in the Markdown of the page at `from` leads to. Throws on a link to a page or public file the site does not have. */
export function checkedLink(href: string, from: string): string {
  const link = siteLink(href, from)
  if (link.path === undefined || site().routes.has(link.path) || link.path.startsWith("/schema/") || existsSync(join(process.cwd(), "public", link.path))) return link.href
  throw new Error(`${from}: links to ${href}, which is not a page`)
}
