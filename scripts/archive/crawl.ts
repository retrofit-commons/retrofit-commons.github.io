/**
 * Fetches each page of the Mercedes-Benz Public Archive once into a cache outside the repository, and keeps a manifest of what it found.
 * Run as `node scripts/archive/crawl.ts <cache directory> [oid to fetch first]...`; stopping and starting it again carries on where it was.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { gunzipSync, gzipSync } from "node:zlib"
import { base, linksOf, totalRows, type Link } from "./links.ts"
import { type Entry, readManifest } from "./manifest.ts"
import { type Crumb, crumbsOf } from "./properties.ts"
import { createQueue, foundUnder } from "./queue.ts"

/** What the site's robots.txt asks of every client. */
const delayMilliseconds = 60_000
const patience = 30
const notFound = 404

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

/** The People section and the drivers' biographies under Motorsports: pages about individuals, which are not collected. */
const individuals = new Set(["326", "2600530"])

const [cache, ...first] = process.argv.slice(2)
if (cache === undefined) throw new Error("usage: node scripts/archive/crawl.ts <cache directory> [oid to fetch first]...")
const pages = join(cache, "pages")
mkdirSync(pages, { recursive: true })
const manifestFile = join(cache, "manifest.json")
const manifest = existsSync(manifestFile) ? readManifest(readFileSync(manifestFile, "utf8")) : new Map<string, Entry>()

const save = () => {
  writeFileSync(`${manifestFile}.part`, JSON.stringify([...manifest], undefined, 1))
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

/** Leaves out a page about an individual, waiting or already fetched, and says whether it did. */
const exclude = (key: string, crumbs: readonly Crumb[] = []): boolean => {
  const entry = manifest.get(key)
  if (entry === undefined || entry.status === "excluded") return false
  if (!foundUnder(manifest, key, individuals) && !crumbs.some(({ oid }) => individuals.has(oid))) return false
  manifest.set(key, { url: entry.url, from: entry.from, status: "excluded", reason: "personal-data" })

  return true
}

/** The trail of a page already in the cache, which says where it sits however it was first found. */
const cachedCrumbs = (key: string): Crumb[] => {
  const file = join(pages, `${key}.html.gz`)

  return existsSync(file) ? crumbsOf(gunzipSync(readFileSync(file)).toString()) : []
}

const queue = createQueue(manifest, new Set(first))
for (const [key, { status }] of manifest) {
  if (!exclude(key, cachedCrumbs(key)) && status === "pending") queue.add(key)
}
save()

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
  // A page found elsewhere may still sit under an individual, and then neither it nor what it links to is kept.
  if (exclude(key, crumbsOf(html))) return
  for (const link of linksOf(html)) {
    if (add(link, key) && !exclude(link.key)) queue.add(link.key)
  }
}

/** Takes the queue one page at a time, waiting between requests; `failures` counts those since the last page that worked. */
const crawl = async (failures: number): Promise<void> => {
  const key = queue.next()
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
    queue.add(key)
  }

  console.log(`${new Date().toISOString()} ${key} known=${String(manifest.size)} pending=${String(queue.size())}`)
  await sleep(delayMilliseconds)
  await crawl(failed)
}

await crawl(0)
save()
