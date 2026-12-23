/**
 * Fetches each page of the Mercedes-Benz Public Archive once into a cache outside the repository, and keeps a manifest of what it found.
 * Run as `node scripts/archive/crawl.ts <cache directory>`; stopping and starting it again carries on where it was.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { gzipSync } from "node:zlib"
import { base, linksOf, totalRows, type Link } from "./links.ts"
import { type Entry, readManifest } from "./manifest.ts"

/** What the site's robots.txt asks of every client. */
const delayMilliseconds = 60_000
const patience = 30
const notFound = 404
/** The relation and information type in the key of a series' list of models. */
const modelsListing = "-1002-2155"

/** The seven top-level sections. */
const sections = {
  "Passenger-Cars": "4146",
  "Commercial-vehicles-trucks-buses-and-vans-until-1945": "15759503",
  "Motorsports": "6715",
  "People": "326",
  "Historic-Press-Releases": "30132631",
  "Illustrated-Chronicle": "4909473",
  "Anniversaries": "195344058",
}
/** The home page, guide, quick start, search and contact pages, which say nothing about any vehicle or person. */
const siteHelp = new Set(["34685039", "195111825", "195187052", "4916401", "4912972"])

const [cache] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/crawl.ts <cache directory>")
const pages = join(cache, "pages")
mkdirSync(pages, { recursive: true })
const manifestFile = join(cache, "manifest.json")
const manifest = existsSync(manifestFile) ? readManifest(readFileSync(manifestFile, "utf8")) : new Map<string, Entry>()

const save = () => {
  writeFileSync(`${manifestFile}.part`, JSON.stringify(Object.fromEntries(manifest), undefined, 1))
  renameSync(`${manifestFile}.part`, manifestFile)
}

/** Records a newly found object, and says whether it is one to fetch. */
const add = (link: Link, from: string): boolean => {
  if (manifest.has(link.key)) return false
  const entry = { url: link.url, from }
  if (link.kind === "other") manifest.set(link.key, { ...entry, status: "excluded", reason: "media-not-imported", type: link.type })
  else if (link.kind === "media-listing") manifest.set(link.key, { ...entry, status: "excluded", reason: "media-not-imported", type: link.label })
  else if (siteHelp.has(link.key)) manifest.set(link.key, { ...entry, status: "excluded", reason: "site-help" })
  else {
    manifest.set(link.key, { ...entry, status: "pending" })

    return true
  }

  return false
}

for (const [slug, oid] of Object.entries(sections)) add({ kind: "page", key: oid, url: `${base}en/instance/ko/${slug}.xhtml?oid=${oid}` }, "section")

/** A tab's listing, and whatever a listing of models names: the way down to the specifications. */
const towardsModels = (key: string, from: string): boolean => key.includes("-") || from.includes(modelsListing)
const queues: { near: string[], rest: string[] } = { near: [], rest: [] }
const enqueue = (key: string, from: string) => {
  (towardsModels(key, from) ? queues.near : queues.rest).push(key)
}
for (const [key, { status, from }] of manifest) {
  if (status === "pending") enqueue(key, from)
}

/** Fetches one page, records what became of it, and queues what it links to. */
const visit = async (key: string, entry: Entry) => {
  const response = await fetch(entry.url, { headers: { "User-Agent": "generic-client" }, signal: AbortSignal.timeout(delayMilliseconds) })
  if (response.status === notFound) {
    manifest.set(key, { url: entry.url, from: entry.from, status: "excluded", reason: "not-found" })

    return
  }

  const html = await response.text()
  if (!response.ok || !html.includes('id="main"')) throw new Error(`status ${String(response.status)}, or not a page of the archive`)
  writeFileSync(join(pages, `${key}.html.gz`), gzipSync(html))
  const rows = totalRows(html)
  manifest.set(key, { url: entry.url, from: entry.from, status: "fetched", ...rows === undefined ? {} : { rows } })
  for (const link of linksOf(html)) {
    if (add(link, key)) enqueue(link.key, key)
  }
}

/** Takes the queue one page at a time, waiting between requests; `failures` counts those since the last page that worked. */
const crawl = async (failures: number, deeper: boolean): Promise<void> => {
  // Every other page is one on the way to the specifications, so whole series arrive early while the breadth is still being covered.
  const key = (deeper ? queues.near.shift() : queues.rest.shift()) ?? queues.near.shift() ?? queues.rest.shift()
  if (key === undefined) return
  const entry = manifest.get(key)
  if (entry === undefined) throw new Error(`${key} is queued but not in the manifest`)
  let failed = 0
  try {
    await visit(key, entry)
    save()
  }
  catch (error) {
    failed = failures + 1
    console.error(`${entry.url}: ${String(error)}`)
    if (failed >= patience) throw new Error(`${String(patience)} failures in a row`, { cause: error })
    enqueue(key, entry.from)
  }

  console.log(`${new Date().toISOString()} ${key} known=${String(manifest.size)} pending=${String(queues.near.length + queues.rest.length)}`)
  await sleep(delayMilliseconds)
  await crawl(failed, !deeper)
}

await crawl(0, false)
save()
