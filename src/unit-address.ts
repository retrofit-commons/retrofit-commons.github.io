/* How a unit is written in addresses and kept in the browser. Nothing here holds anything but what was chosen: no number of one particular unit is ever written. */

/** Where the build writes what a host's pages work their tables out from. */
export function hostFile(host: string): string {
  return `/units/${host}.json`
}

/** The parameter naming the host on a page that is not one of the host's own. */
const hostParameter = "of"

/** A table's own parameters carry its heading before a dot; these are the rest of what a page keeps of how it is read. */
const readingParameters = new Set(["sort", "page", "by"])

/** The parameters of an address that say which unit is meant. */
function unitEntries(search: Readonly<URLSearchParams>): [string, string][] {
  return [...search].filter(([key]) => key !== hostParameter && !key.includes(".") && !readingParameters.has(key))
}

/**
 * The address to go to from `from` when a link leads to `to`, with the chosen unit carried along. `host` is the host of the page at `from`, where it is one of a host's.
 * Both are addresses within the site.
 */
export function carried(from: URL, to: URL, host: string | undefined): URL {
  const meant = host ?? from.searchParams.get(hostParameter) ?? undefined
  const entries = unitEntries(from.searchParams)
  if (meant === undefined || entries.length === 0) return to
  const next = new URL(to)
  for (const [key, value] of entries) if (!next.searchParams.has(key)) next.searchParams.set(key, value)
  const within = next.pathname === `/${meant}` || next.pathname.startsWith(`/${meant}/`)
  if (!within) next.searchParams.set(hostParameter, meant)

  return next
}

export interface SavedUnit {
  name: string
  /** The path and query of a page. */
  address: string
}

/** The saved units in what storage holds, or none when it holds something else. */
export function savedUnits(stored: string | null): SavedUnit[] {
  const parsed: unknown = stored === null ? [] : JSON.parse(stored)
  if (!Array.isArray(parsed)) return []

  return parsed.flatMap((each: unknown) => (isSaved(each) ? [{ name: each.name, address: each.address }] : []))
}

function isSaved(value: unknown): value is SavedUnit {
  return typeof value === "object" && value !== null && "name" in value && "address" in value && typeof value.name === "string" && typeof value.address === "string" && value.address.startsWith("/items/")
}
