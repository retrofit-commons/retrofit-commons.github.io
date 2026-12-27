/**
 * Indexes the archive's pages that hold no specifications, such as its chronicle, anniversaries, press releases and motorsport pages. Their prose is not copied: one resource for each subsection cites every page under it by its title.
 * Run as `node scripts/archive/resources.ts <cache directory>`; it rewrites its folder from the cache.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { z } from "zod"
import { newKey } from "./merge.ts"
import { readCache } from "./pages.ts"
import { crumbsOf, propertiesOf, titleOf } from "./properties.ts"

const folder = "data/resources/mercedes-benz-public-archive"
/** Properties of dated events, which are prose; a page with any other property holds specifications and is imported instead. */
const eventCodes = /^(?:EVT_|$| )/u

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/resources.ts <cache directory>")

const { manifest, html } = readCache(cache)
const today = new Date().toISOString().slice(0, "yyyy-mm-dd".length)

const recorded = z.looseObject({ sources: z.array(z.looseObject({ retrieved: z.string(), url: z.string() })) })
/** The date each page was first recorded as read, so that indexing it again changes nothing. */
const firstRead = new Map((existsSync(folder) ? readdirSync(folder) : []).flatMap((file) => recorded.parse(JSON.parse(readFileSync(`${folder}/${file}`, "utf8"))).sources.map(({ url, retrieved }) => [url, retrieved] as const)))

const pages = [...manifest].flatMap(([key, { status, url }]) => {
  // A key with a hyphen is a listing, which only says which pages there are.
  const page = status === "fetched" && !key.includes("-") ? html(key) : undefined
  if (page === undefined || !propertiesOf(page).every(({ code }) => eventCodes.test(code))) return []
  const [section, subsection] = crumbsOf(page)
  // An event's date is a fact and is kept; its description is the archive's prose and is not.
  const dates = [...new Set(propertiesOf(page).filter(({ code }) => code === "EVT_DATUM").map(({ value }) => value))]
  // A section's own page has no trail leading to it, and is named by its title.
  const heading = titleOf(page) ?? section?.name
  if (heading === undefined) throw new Error(`${url} has neither a title nor a trail`)
  const title = dates.length === 0 ? heading : `${heading} (${dates.join(", ")})`

  const name = section?.name ?? heading

  return [{ url, title, group: subsection === undefined ? name : `${name}: ${subsection.name}` }]
})

rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })

for (const [group, members] of Map.groupBy(pages, (page) => page.group)) {
  const sources = members.toSorted((first, second) => first.url.localeCompare(second.url)).map(({ url, title }) => ({ retrieved: firstRead.get(url) ?? today, title, url }))
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/resource.schema.json",
    name: `${group} (Mercedes-Benz Public Archive)`,
    resourceType: "other",
    sources,
    type: "resource",
    url: sources[0]?.url,
  }
  writeFileSync(`${folder}/${newKey(group, undefined)}.json`, `${JSON.stringify(record, undefined, 2)}\n`)
}

console.log(`${String(pages.length)} pages indexed`)
