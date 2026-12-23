/**
 * The order in which pages are fetched. Sections take turns, so that none waits for a larger one to finish, and within a section every other page is one on the way to the specifications.
 */

/** The relation and information type in the key of a series' list of models. */
const modelsListing = "-1002-2155"

export interface Found { from: string }
interface Lanes { near: string[], rest: string[], nearNext: boolean }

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

export const createQueue = (manifest: ReadonlyMap<string, Found>): Queue => {
  const sections = new Map<string, Lanes>()
  let turn = 0

  return {
    add: (key: string): void => {
      const section = sectionOf(manifest, key)
      const lanes = sections.get(section) ?? { near: [], rest: [], nearNext: false }
      sections.set(section, lanes)
      const near = key.endsWith(modelsListing) || (manifest.get(key)?.from.endsWith(modelsListing) ?? false)
      lanes[near ? "near" : "rest"].push(key)
    },
    next: (): string | undefined => {
      const waiting = [...sections.values()].filter(({ near, rest }) => near.length + rest.length > 0)
      const lanes = waiting[turn % waiting.length]
      if (lanes === undefined) return undefined
      turn += 1
      const [first, second] = lanes.nearNext ? [lanes.near, lanes.rest] : [lanes.rest, lanes.near]
      lanes.nearNext = !lanes.nearNext

      return first.shift() ?? second.shift()
    },
    size: (): number => [...sections.values()].reduce((total, { near, rest }) => total + near.length + rest.length, 0),
  }
}
