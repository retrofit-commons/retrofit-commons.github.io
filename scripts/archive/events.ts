/**
 * Records the archive's race and record-run pages, one item for each: what was run, when, where, how far and how fast. Their descriptions are prose and are not copied.
 * Run as `node scripts/archive/events.ts <cache directory>`; it rewrites its folder from the cache.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { z } from "zod"
import { newKey } from "./merge.ts"
import { readCache } from "./pages.ts"
import { propertiesOf, titleOf } from "./properties.ts"

const folder = "data/items/mercedes-benz-motorsport-events"
/** The record's field for each of the page's properties; an empty name marks prose, which is left on the page. */
const fieldOf: Readonly<Record<string, string>> = {
  IR_RACE_AVG_SPEED: "winnersAverageSpeed",
  IR_RACE_DATE: "date",
  IR_RACE_DESCRIPTION: "",
  IR_RACE_DESIGNATION: "designation",
  IR_RACE_DISTANCE: "raceDistance",
  IR_RACE_LAP_LENGTH: "lapLength",
  IR_RACE_LOCATION: "location",
  IR_RACE_RACETRACK: "track",
}

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/events.ts <cache directory>")

const { manifest, html } = readCache(cache)
const today = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
const recorded = z.looseObject({ sources: z.array(z.looseObject({ retrieved: z.string(), url: z.string() })) })
/** The date each page was first recorded as read, so that importing it again changes nothing. */
const firstRead = new Map((existsSync(folder) ? readdirSync(folder) : []).flatMap((file) => recorded.parse(JSON.parse(readFileSync(`${folder}/${file}`, "utf8"))).sources.map(({ url, retrieved }) => [url, retrieved] as const)))

const events = [...manifest].flatMap(([key, { status, url }]) => {
  const page = status === "fetched" && !key.includes("-") ? html(key) : undefined
  if (page === undefined) return []
  const properties = propertiesOf(page)
  if (!properties.some(({ code }) => code.startsWith("IR_RACE_"))) return []
  const title = titleOf(page)
  if (title === undefined) throw new Error(`${url} has no title`)
  const fields = new Map<string, string[]>()
  for (const { code, value } of properties) {
    const field = fieldOf[code]
    if (field === undefined) throw new Error(`${url}: ${code} has no field`)
    if (field !== "" && value !== "") fields.set(field, [...fields.get(field) ?? [], value])
  }

  return [{ key, url, title, fields }]
})

rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })

for (const { key, url, title, fields } of events) {
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/kinds/motorsport-event.schema.json",
    ...Object.fromEntries([...fields].map(([field, values]) => [field, values.join("; ")])),
    kind: "kinds/motorsport-event",
    // The year tells apart the runs of one event, which share a title.
    name: [title, ...fields.get("date") ?? []].join(", "),
    sources: [{ retrieved: firstRead.get(url) ?? today, url }],
    type: "item",
  }
  const sorted = Object.fromEntries(Object.entries(record).toSorted(([first], [second]) => first < second ? -1 : 1))
  writeFileSync(`${folder}/${newKey(title, key)}.json`, `${JSON.stringify(sorted, undefined, 2)}\n`)
}

console.log(`${String(events.length)} events recorded`)
