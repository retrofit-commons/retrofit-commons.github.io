/* How a unit is written in addresses and kept in the browser. Nothing here holds anything but what was chosen: no number of one particular unit is ever written. */

/** Where the build writes what a host's pages work their tables out from. */
export function hostFile(host: string): string {
  return `/units/${host}.json`
}

/** The parameter naming the host on a page that is not one of the host's own. */
const hostParameter = "of"

/** What the parameters saying how a page's tables are viewed start with. */
export const viewPrefix = "view."

/**
 * The address to go to from `from` when a link leads to `to`, with the chosen unit carried along. `host` is the host of the page at `from`, where it is one of a host's.
 * `own` is the query of what the page itself is of, which goes with a link that leaves the host, since the page it leads to would not know it.
 * How the tables are viewed goes with a link that stays within the host.
 * Otherwise only the parameters named in `keys` are carried, so that nothing else typed into an address travels with a reader. Both are addresses within the site.
 */
export function carried(from: URL, to: URL, { host, keys, own = "" }: Readonly<{ host: string | undefined; keys: readonly string[]; own?: string }>): URL {
  const meant = host ?? from.searchParams.get(hostParameter) ?? undefined
  if (meant === undefined) return to
  const within = to.pathname === `/${meant}` || to.pathname.startsWith(`/${meant}/`)
  const entries = [...new Map([...(within ? [] : new URLSearchParams(own)), ...from.searchParams])].filter(([key]) => keys.includes(key) || (within && key.startsWith(viewPrefix)))
  if (entries.length === 0) return to
  const next = new URL(to)
  for (const [key, value] of entries) if (!next.searchParams.has(key)) next.searchParams.set(key, value)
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
