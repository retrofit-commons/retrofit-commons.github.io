/** Writes what the cached pages say into the records. Run as `node scripts/archive/import.ts <cache directory>`; running it again changes nothing. */
import { readFileSync, writeFileSync } from "node:fs"
import { combinePhases } from "./fields.ts"
import { isCar, matchVariant, mergeVariant, newKey, type Variant } from "./merge.ts"
import { incompleteHosts, modelPages } from "./pages.ts"

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/import.ts <cache directory>")

const pages = modelPages(cache)
const incomplete = incompleteHosts(cache)
const today = new Date().toISOString().slice(0, "yyyy-mm-dd".length)

/** The date a page was first recorded as read, so that importing it again changes nothing. */
const retrieved = (variant: Variant, url: string): string => variant.sources?.flatMap((entry) => typeof entry !== "string" && entry.url === url && typeof entry.retrieved === "string" ? [entry.retrieved] : [])[0] ?? today

/** Records keep their keys in code unit order, which the linter requires. */
const sortedKeys = (_key: string, value: unknown): unknown => value === null || typeof value !== "object" || Array.isArray(value) ? value : Object.fromEntries(Object.entries(value).toSorted(([first], [second]) => first < second ? -1 : 1))

for (const host of new Set(pages.map((page) => page.host))) {
  if (incomplete.has(host)) {
    console.log(`${host}: waiting for the rest of its pages`)
    continue
  }

  const record: unknown = JSON.parse(readFileSync(host, "utf8"))
  if (!isCar(record)) throw new Error(`${host} is not a car with variants`)
  const described = Map.groupBy(pages.filter((page) => page.host === host), (page) => {
    const found = matchVariant(record.variant, page.name, page.fields.code)
    if (found !== undefined) return found
    const key = newKey(page.name, page.fields.code)
    // A recorded variant under this key with another name or code is a different variant.
    const taken = record.variant[key]
    if (taken !== undefined) throw new Error(`${page.url}: ${key} is already ${taken.name}`)

    return key
  })
  for (const [key, phases] of described) {
    const variant = record.variant[key] ?? { name: phases[0]?.name ?? key }
    const inOrder = phases.toSorted((first, second) => first.years.localeCompare(second.years))
    record.variant[key] = mergeVariant(variant, combinePhases(inOrder), inOrder.map(({ url }) => ({ url, retrieved: retrieved(variant, url) })))
  }
  writeFileSync(host, `${JSON.stringify(record, sortedKeys, 2)}\n`)
  console.log(`${host}: ${String(described.size)} variants`)
}
