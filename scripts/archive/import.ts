/** Writes what the cached pages say into the records. Run as `node scripts/archive/import.ts <cache directory>`; running it again changes nothing. */
import { readFileSync, writeFileSync } from "node:fs"
import { combinePhases } from "./fields.ts"
import { isCar, matchVariant, mergeVariant, type Variant } from "./merge.ts"
import { incompleteHosts, modelPages } from "./pages.ts"

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/import.ts <cache directory>")

const pages = modelPages(cache)
const incomplete = incompleteHosts(cache)
const today = new Date().toISOString().slice(0, "yyyy-mm-dd".length)

/** The date a page was first recorded as read, so that importing it again changes nothing. */
const retrieved = (variant: Variant, url: string): string => variant.sources?.flatMap((entry) => typeof entry !== "string" && entry.url === url && typeof entry.retrieved === "string" ? [entry.retrieved] : [])[0] ?? today

for (const host of new Set(pages.map((page) => page.host))) {
  if (incomplete.has(host)) {
    console.log(`${host}: waiting for the rest of its pages`)
    continue
  }

  const record: unknown = JSON.parse(readFileSync(host, "utf8"))
  if (!isCar(record)) throw new Error(`${host} is not a car with variants`)
  const described = Map.groupBy(pages.filter((page) => page.host === host), (page) => {
    const found = matchVariant(record.variant, page.name, page.fields.code)
    if (found === undefined) throw new Error(`${page.url}: ${page.name} is not a recorded variant of ${host}`)

    return found
  })
  for (const [key, phases] of described) {
    const variant = record.variant[key]
    if (variant === undefined) throw new Error(`${key} is not in ${host}`)
    const inOrder = phases.toSorted((first, second) => first.years.localeCompare(second.years))
    record.variant[key] = mergeVariant(variant, combinePhases(inOrder), inOrder.map(({ url }) => ({ url, retrieved: retrieved(variant, url) })))
  }
  writeFileSync(host, `${JSON.stringify(record, undefined, 2)}\n`)
  console.log(`${host}: ${String(described.size)} variants`)
}
