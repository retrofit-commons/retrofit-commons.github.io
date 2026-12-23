/** The model pages of the mapped series in the crawl cache. */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"
import { variantFields, type Fields } from "./fields.ts"
import { chapters, series } from "./hosts.ts"
import { newKey } from "./merge.ts"
import { type Entry, readManifest } from "./manifest.ts"
import { type Crumb, crumbsOf, propertiesOf, titleOf } from "./properties.ts"

/** The series a model page belongs to, and the car record that series is part of. */
export interface Series { oid: string, name: string, url: string, host: string, years: string, maker?: { maker: string, name: string } }
export interface ModelPage { key: string, url: string, series: Series, name: string, fields: Fields }

export const readCache = (cache: string): { manifest: Map<string, Entry>, html: (key: string) => string | undefined } => ({
  manifest: readManifest(readFileSync(join(cache, "manifest.json"), "utf8")),
  html: (key) => {
    const file = join(cache, "pages", `${key}.html.gz`)

    return existsSync(file) ? gunzipSync(readFileSync(file)).toString() : undefined
  },
})

/** The record a series belongs to: the one it is mapped to, or in a chapter recorded from the archive alone, one of its own. */
const seriesOf = (crumbs: readonly Crumb[], manifest: ReadonlyMap<string, Entry>): Series | undefined => {
  const [, chapter, ...below] = crumbs.slice(0, -1)
  const own = below.at(-1) ?? chapter
  const url = own === undefined ? undefined : manifest.get(own.oid)?.url
  if (own === undefined || url === undefined) return undefined
  const mapped = series[own.oid]
  if (mapped !== undefined) return { oid: own.oid, name: own.name, url, host: mapped.host, years: mapped.years }
  const maker = chapter === undefined ? undefined : chapters[chapter.oid]

  return maker === undefined ? undefined : { oid: own.oid, name: own.name, url, host: `data/items/${maker.maker}/${newKey(own.name, undefined)}.json`, years: "", maker }
}

export const modelPages = (cache: string): ModelPage[] => {
  const { manifest, html } = readCache(cache)

  return [...manifest].flatMap(([key, { status, url }]) => {
    const page = status === "fetched" ? html(key) : undefined
    if (page === undefined) return []
    const properties = propertiesOf(page).filter(({ code }) => code.startsWith("PKW_"))
    const found = properties.length === 0 ? undefined : seriesOf(crumbsOf(page), manifest)
    if (found === undefined) return []
    const name = titleOf(page)
    if (name === undefined) throw new Error(`${url} has no title`)

    return [{ key, url, series: found, name, fields: variantFields(properties) }]
  })
}

/** The records with a series whose model pages are not all in the cache yet, whose variants would be only partly described. */
export const incompleteHosts = (cache: string, pages: readonly ModelPage[]): Set<string> => {
  const { manifest } = readCache(cache)
  const all = new Map([...Object.entries(series).map(([oid, { host }]) => [oid, host] as const), ...pages.map((page) => [page.series.oid, page.series.host] as const)])

  return new Set([...all].flatMap(([oid, host]) => {
    const listing = `${oid}-1002-2155`
    const waiting = manifest.get(oid)?.status !== "fetched" || [...manifest].some(([key, entry]) => entry.status === "pending" && (key === listing || entry.from === oid || entry.from === listing))

    return waiting ? [host] : []
  }))
}
