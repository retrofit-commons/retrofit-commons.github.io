/**
 * The order in which pages are fetched. Sections take turns, so that none waits for a larger one to finish, and within a section every other page is one on the way to the specifications.
 */

/** The relation and information type in the key of a series' list of models. */
const modelsListing = "-1002-2155"

export interface Found { from: string }
interface Lanes { near: string[], rest: string[], nearNext: boolean }

/** Whether a page is one of the given pages or was found, at any remove, through one of them. */
export const foundUnder = (manifest: ReadonlyMap<string, Found>, key: string, roots: ReadonlySet<string>): boolean => {
  if (roots.has(key)) return true
  const from = manifest.get(key)?.from

  return from !== undefined && foundUnder(manifest, from, roots)
}

/** The section a page was first found under: the page at the head of its chain of discovery. */
const sectionOf = (manifest: ReadonlyMap<string, Found>, key: string): string => {
  const from = manifest.get(key)?.from
  if (from === undefined) throw new Error(`${key} is not in the manifest`)

  return from === "section" ? key : sectionOf(manifest, from)
}

export interface Queue {
  add: (key: string) => void
  /** The key to fetch now, removed from the queue; undefined when nothing waits. */
  next: () => string | undefined
  size: () => number
}

/** `first` names pages by oid that are wanted before their turn: each one, its tabs and what they link to. */
export const createQueue = (manifest: ReadonlyMap<string, Found>, first: ReadonlySet<string> = new Set()): Queue => {
  const urgent: string[] = []
  const wanted = (key: string): boolean => first.has(key.split("-")[0] ?? "")
  const sections = new Map<string, Lanes>()
  let turn = 0

  return {
    add: (key: string): void => {
      if (wanted(key) || wanted(manifest.get(key)?.from ?? "")) {
        urgent.push(key)

        return
      }
      const section = sectionOf(manifest, key)
      const lanes = sections.get(section) ?? { near: [], rest: [], nearNext: false }
      sections.set(section, lanes)
      const near = key.endsWith(modelsListing) || (manifest.get(key)?.from.endsWith(modelsListing) ?? false)
      lanes[near ? "near" : "rest"].push(key)
    },
    next: (): string | undefined => {
      const asked = urgent.shift()
      if (asked !== undefined) return asked
      const waiting = [...sections.values()].filter(({ near, rest }) => near.length + rest.length > 0)
      const lanes = waiting[turn % waiting.length]
      if (lanes === undefined) return undefined
      turn += 1
      const [now, then] = lanes.nearNext ? [lanes.near, lanes.rest] : [lanes.rest, lanes.near]
      lanes.nearNext = !lanes.nearNext

      return now.shift() ?? then.shift()
    },
    size: (): number => [...sections.values()].reduce((total, { near, rest }) => total + near.length + rest.length, urgent.length),
  }
}
