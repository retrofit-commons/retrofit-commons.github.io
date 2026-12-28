/**
 * Says whether everything the crawl found is in the records. Run as `node scripts/archive/coverage.ts <cache directory>`; it exits 0 only when nothing is left.
 * It reads the records themselves, so that it does not depend on how the importer put them there.
 */
import { globSync, readFileSync } from "node:fs"
import { z } from "zod"
import { readCache } from "./pages.ts"
import { propertiesOf } from "./properties.ts"

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/coverage.ts <cache directory>")

const citation = z.union([z.string(), z.looseObject({ url: z.string() })])
const citing = z.looseObject({ sources: z.array(citation).optional(), url: z.string().optional() })

/** Every string and number anywhere within a value. */
const leaves = (value: unknown): string[] => {
  if (typeof value === "string" || typeof value === "number") return [String(value)]

  return value === null || typeof value !== "object" ? [] : Object.values(value).flatMap(leaves)
}

/** For each address a record cites, everything those records say. */
const said = new Map<string, string[]>()
const read = (value: unknown): void => {
  if (value === null || typeof value !== "object") return
  const record = citing.safeParse(value)
  if (record.success) {
    const urls = [...(record.data.sources ?? []).map((entry) => typeof entry === "string" ? entry : entry.url), ...record.data.url === undefined ? [] : [record.data.url]]
    for (const url of urls) said.set(url, [...said.get(url) ?? [], ...leaves(value)])
  }
  for (const inner of Object.values(value)) read(inner)
}
for (const file of globSync("data/**/*.json")) read(JSON.parse(readFileSync(file, "utf8")))

const { manifest, html } = readCache(cache)
const problems = new Map<string, number>()
const note = (problem: string): void => void problems.set(problem, (problems.get(problem) ?? 0) + 1)
if (manifest.size === 0) note("the manifest is empty")

for (const [key, entry] of manifest) {
  // A listing only says which pages there are, and each of those is in the manifest itself.
  if (entry.status === "excluded" || key.includes("-")) {
    if (entry.status === "pending") note("waiting to be fetched")
    continue
  }
  if (entry.status === "pending") {
    note("waiting to be fetched")
    continue
  }
  const page = html(key)
  if (page === undefined) {
    note("fetched but not in the cache")
    continue
  }
  const properties = propertiesOf(page)
  if (properties.length !== [...page.matchAll(/<li class="property /gu)].length) note("has facts the parser does not read")
  const recorded = said.get(entry.url)
  if (recorded === undefined) {
    note("cited by no record")
    continue
  }
  for (const { code, value } of properties) {
    // Prose is linked, never copied: the terms of the archive and of this repository forbid it.
    if (code !== "EVT_BESCHREIBUNG" && code !== "IR_RACE_DESCRIPTION" && value !== "" && !recorded.some((text) => text.includes(value))) note(`value of ${code} not recorded`)
  }
}

for (const [problem, count] of [...problems].toSorted(([, first], [, second]) => second - first)) console.log(`${String(count)} ${problem}`)
console.log(`${String(manifest.size)} found, ${String(problems.size)} kinds of problem`)
process.exitCode = problems.size === 0 ? 0 : 1
