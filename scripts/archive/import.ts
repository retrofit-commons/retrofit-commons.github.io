/** Writes what the cached pages say into the records. Run as `node scripts/archive/import.ts <cache directory>`; running it again changes nothing. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { z } from "zod"
import { combinePhases } from "./fields.ts"
import { isCar, matchVariant, mergeVariant, newKey, titleName, type Variant } from "./merge.ts"
import { incompleteHosts, modelPages, type Series } from "./pages.ts"

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/import.ts <cache directory>")

const pages = modelPages(cache)
const incomplete = incompleteHosts(cache, pages)
const schema = "https://retrofit-commons.github.io/schema/"
const sourced = z.array(z.union([z.string(), z.looseObject({ url: z.string() })]))
const today = new Date().toISOString().slice(0, "yyyy-mm-dd".length)

/** The date a page was first recorded as read, so that importing it again changes nothing. */
const retrieved = (variant: Variant, url: string): string => variant.sources?.flatMap((entry) => typeof entry !== "string" && entry.url === url && typeof entry.retrieved === "string" ? [entry.retrieved] : [])[0] ?? today

/** Records keep their keys in code unit order, which the linter requires. */
const sortedKeys = (_key: string, value: unknown): unknown => value === null || typeof value !== "object" || Array.isArray(value) ? value : Object.fromEntries(Object.entries(value).toSorted(([first], [second]) => first < second ? -1 : 1))

const writeRecord = (file: string, record: unknown): void => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(record, sortedKeys, 2)}\n`)
}

/** The car a series makes where none is recorded, with its maker. */
const newCar = (series: Series, maker: Readonly<NonNullable<Series["maker"]>>): unknown => {
  const organisation = `data/organisations/${maker.maker}.json`
  if (!existsSync(organisation)) writeRecord(organisation, { $schema: `${schema}organisation.schema.json`, type: "organisation", name: maker.name, activity: "manufacturer" })

  return { $schema: `${schema}kinds/car.schema.json`, type: "item", kind: "kinds/car", maker: `organisations/${maker.maker}`, name: series.name, configurationsPartial: true, variant: {} }
}

for (const host of new Set(pages.map((page) => page.series.host))) {
  if (incomplete.has(host)) {
    console.log(`${host}: waiting for the rest of its pages`)
    continue
  }

  const ofHost = pages.filter((page) => page.series.host === host)
  const [{ series } = {}] = ofHost
  const record: unknown = existsSync(host) || series?.maker === undefined ? JSON.parse(readFileSync(host, "utf8")) : newCar(series, series.maker)
  if (!isCar(record)) throw new Error(`${host} is not a car with variants`)
  // A car recorded before any of its variants has none yet.
  record.variant ??= {}
  const variants = record.variant
  const described = Map.groupBy(ofHost, (page) => {
    const found = matchVariant(variants, page.name, page.fields.code)
    if (found !== undefined) return found
    const key = newKey(titleName(page.name), page.fields.code)
    // A recorded variant under this key with another name or code is a different variant.
    const taken = variants[key]
    if (taken !== undefined) throw new Error(`${page.url}: ${key} is already ${taken.name}`)

    return key
  })
  for (const [key, phases] of described) {
    const variant = variants[key] ?? { name: titleName(phases[0]?.name ?? key) }
    const inOrder = phases.toSorted((first, second) => first.series.years.localeCompare(second.series.years))
    variants[key] = mergeVariant(variant, combinePhases(inOrder.map((page) => ({ years: page.series.years, fields: page.fields }))), inOrder.map(({ url }) => ({ url, retrieved: retrieved(variant, url) })))
  }
  // The car cites each series page it is made from.
  const cited = sourced.parse(record.sources ?? [])
  const missing = [...new Set(ofHost.map((page) => page.series.url))].filter((url) => !cited.some((entry) => (typeof entry === "string" ? entry : entry.url) === url))
  writeRecord(host, missing.length === 0 ? record : { ...record, sources: [...cited, ...missing.map((url) => ({ url, retrieved: today }))] })
  console.log(`${host}: ${String(described.size)} variants`)
}
