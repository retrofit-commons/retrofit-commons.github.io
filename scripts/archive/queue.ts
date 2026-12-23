/**
 * The order in which pages are fetched: the vehicles first, newest first. Index pages of the vehicle sections carry no years and come before any dated page, because they are how the series are found.
 */

/** The top-level sections that describe vehicles by series: passenger cars, and commercial vehicles. */
const vehicleSections = new Set(["4146", "15759503"])

/** A span of years in an address, such as "2009---2013". A lone year, as in "since 1946", is not one. */
const span = /\d{4}-+(\d{4})/u

export interface Found { from: string, url: string }

/** Whether a page is one of the given pages or was found, at any remove, through one of them. */
export const foundUnder = (manifest: ReadonlyMap<string, Found>, key: string, roots: ReadonlySet<string>): boolean => {
  if (roots.has(key)) return true
  const from = manifest.get(key)?.from

  return from !== undefined && foundUnder(manifest, from, roots)
}

/** The last year a page covers: the end of the span in its own address, or else in that of the nearest page it was found through. */
const lastYear = (manifest: ReadonlyMap<string, Found>, key: string): number | undefined => {
  const found = manifest.get(key)
  if (found === undefined) return undefined
  const year = span.exec(new URL(found.url).pathname)?.[1]

  return year === undefined ? lastYear(manifest, found.from) : Number(year)
}

export interface Queue {
  add: (key: string) => void
  /** The key to fetch now, removed from the queue; undefined when nothing waits. */
  next: () => string | undefined
  size: () => number
}

/** A lower rank is fetched sooner; pages of equal rank go in the order they were added. */
const rankOf = (manifest: ReadonlyMap<string, Found>, key: string): number => {
  if (!manifest.has(key)) throw new Error(`${key} is not in the manifest`)
  const year = lastYear(manifest, key)
  if (!foundUnder(manifest, key, vehicleSections)) return Number.MAX_SAFE_INTEGER

  return year === undefined ? Number.MIN_SAFE_INTEGER : -year
}

export const createQueue = (manifest: ReadonlyMap<string, Found>): Queue => {
  const waiting: { key: string, rank: number }[] = []

  return {
    add: (key: string): void => {
      const rank = rankOf(manifest, key)
      const later = waiting.findIndex((each) => each.rank > rank)
      waiting.splice(later === -1 ? waiting.length : later, 0, { key, rank })
    },
    next: (): string | undefined => waiting.shift()?.key,
    size: (): number => waiting.length,
  }
}
