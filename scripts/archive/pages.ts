/** The model pages of the mapped series in the crawl cache. */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"
import { variantFields, type Fields } from "./fields.ts"
import { series } from "./hosts.ts"
import { type Entry, readManifest } from "./manifest.ts"
import { crumbsOf, propertiesOf, titleOf } from "./properties.ts"

export interface ModelPage { key: string, url: string, host: string, years: string, name: string, fields: Fields }

export const readCache = (cache: string): { manifest: Map<string, Entry>, html: (key: string) => string | undefined } => ({
  manifest: readManifest(readFileSync(join(cache, "manifest.json"), "utf8")),
  html: (key) => {
    const file = join(cache, "pages", `${key}.html.gz`)

    return existsSync(file) ? gunzipSync(readFileSync(file)).toString() : undefined
  },
})

export const modelPages = (cache: string): ModelPage[] => {
  const { manifest, html } = readCache(cache)

  return [...manifest].flatMap(([key, { status, url }]) => {
    const page = status === "fetched" ? html(key) : undefined
    if (page === undefined) return []
    const properties = propertiesOf(page)
    const parent = crumbsOf(page).slice(0, -1).at(-1)?.oid
    const mapped = parent === undefined ? undefined : series[parent]
    if (mapped === undefined || properties.length === 0) return []
    const name = titleOf(page)
    if (name === undefined) throw new Error(`${url} has no title`)

    return [{ key, url, host: mapped.host, years: mapped.years, name, fields: variantFields(properties) }]
  })
}

/** The hosts with a mapped series whose model pages are not all in the cache yet, whose variants would be only partly described. */
export const incompleteHosts = (cache: string): Set<string> => {
  const { manifest } = readCache(cache)

  return new Set(Object.entries(series).flatMap(([oid, { host }]) => {
    const listing = `${oid}-1002-2155`
    const waiting = [...manifest].some(([key, entry]) => entry.status === "pending" && (key === oid || entry.from === oid || entry.from === listing))

    return manifest.get(listing)?.status === "fetched" && !waiting ? [] : [host]
  }))
}
