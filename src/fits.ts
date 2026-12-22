import { range, type When } from "./definitions.ts"
import { listed, positionsTaken, rulesOf } from "./exclusion.ts"
import type { Model, Node } from "./model.ts"
import { isObject } from "./tree.ts"
import { type Applies, applicability, group, isHost, measureOf, ownerOf } from "./when.ts"

export interface Link {
  text: string
  link: string
}

/** Text and links in reading order. */
export type Phrase = (Link | string)[]

const joined = (parts: readonly Phrase[], word: string): Phrase => parts.flatMap((part, index) => (index === 0 ? part : [word, ...part]))

const comparisons: Readonly<Record<string, string>> = { gt: "after", gte: "from", lt: "before", lte: "up to", eq: "is", neq: "is not" }

/** A window of a measure, or one bound of it, in words. */
function bounded(model: Model, path: string, words: string): Phrase {
  return [`${measureOf(model, path)?.name ?? path} ${words}`]
}

/** A condition as words and links, so that no part of it is dropped or turned round. */
export function phrase(model: Model, when: unknown): Phrase {
  if (Array.isArray(when)) return joined(when.map((path) => phrase(model, path)), ", ")
  // Within its own item, a value or configuration needs no more than its name.
  if (typeof when === "string") return [{ text: model.nodes.get(when)?.name ?? when, link: `/${when}` }]
  if (!isObject(when)) return []
  const window = range.safeParse(when)
  if (window.success) {
    const { of, from, to } = window.data
    if (from === undefined) return bounded(model, of, `up to ${String(to)}`)

    if (to === undefined) return bounded(model, of, `from ${String(from)}`)

    return bounded(model, of, from === to ? String(from) : `${String(from)} to ${String(to)}`)
  }
  if (when.kind === "compare" && isObject(when.left) && typeof when.left.key === "string") {
    const { key } = when.left
    if (measureOf(model, key) === undefined) return phrase(model, key)
    const right = isObject(when.right) ? String(when.right.value) : ""

    return bounded(model, key, `${comparisons[String(when.op)] ?? String(when.op)} ${right.replace("T00:00:00Z", "")}`)
  }
  if (when.kind === "not") return ["not ", ...phrase(model, when.operand)]
  if (when.kind === "and" || when.kind === "or") return ["(", ...joined([phrase(model, when.left), phrase(model, when.right)], ` ${when.kind} `), ")"]

  return ["see the record"]
}

const filled = new WeakMap<Model, Map<string, Set<string>>>()

/** The positions of a host that its configurations say what fills, such as the engine and gearbox. */
export function configuredPositions(model: Model, host: string): ReadonlySet<string> {
  let found = filled.get(model)
  if (found === undefined) {
    found = new Map()
    filled.set(model, found)
    for (const node of model.nodes.values()) {
      if (node.type !== "configuration" || node.owner === undefined) continue
      const positions = found.get(node.owner) ?? new Set<string>()
      found.set(node.owner, positions)
      for (const member of listed(node)) for (const position of positionsTaken(model, member)) positions.add(position)
    }
  }

  return found.get(host) ?? new Set<string>()
}

/** Whether a thing is one of the ways a host is made, such as its gearbox, and not something fitted or chosen besides. */
function made(model: Model, host: string, path: string): boolean {
  const node = model.nodes.get(path)
  if (node?.owner === host) return true

  return node?.type === "item" && positionsTaken(model, path).some((position) => configuredPositions(model, host).has(position))
}

/** A thing that must be had: an option by its code, anything else by its name. */
function needed(model: Model, path: string): Phrase {
  const node = model.nodes.get(path)
  const code = node?.data.code
  if (node?.kind === "kinds/option" && typeof code === "string") return ["option ", { text: code, link: `/${path}` }]

  return phrase(model, path)
}

/** What the things in a row require on this host, and what they are limited to there. */
function demanded(model: Model, host: string, things: readonly string[]): { paths: string[]; limits: When[] } {
  const { requires, only } = rulesOf(model)
  const paths = things.flatMap((thing) => (requires.get(thing) ?? []).flatMap((edge) => edge.roles[model.relations.get(edge.relation)?.object ?? ""] ?? []))
  const limits = things.flatMap((thing) =>
    (only.get(thing) ?? []).flatMap((edge) => (edge.roles[model.relations.get(edge.relation)?.object ?? ""]?.includes(host) === true && edge.when !== undefined ? [edge.when] : [])),
  )

  return { paths: [...new Set(paths)], limits }
}

/** The names of the dimensions and positions that the paths ask about and `unit` says nothing of. */
function unestablished(model: Model, unit: Node, paths: readonly string[]): string[] {
  const host = unit.owner ?? unit.id
  const has = unit.type === "configuration" ? listed(unit) : [unit.id]
  const kind = model.kinds.get(model.nodes.get(host)?.kind ?? "")
  const said = new Set(has.flatMap((path) => [model.nodes.get(path)?.dimension ?? "", ...positionsTaken(model, path)]))
  const missing = paths.flatMap((path) => {
    const node = model.nodes.get(path)
    if (node?.owner === host && node.dimension !== undefined) return said.has(node.dimension) ? [] : [kind?.dimensions?.[node.dimension]?.name ?? node.dimension]

    return positionsTaken(model, path).flatMap((position) => (configuredPositions(model, host).has(position) && !said.has(position) ? [kind?.positions?.[position]?.name ?? position] : []))
  })

  return [...new Set(missing)]
}

interface Fitting {
  /** The page the row is on. */
  at: string
  /** The hosts the record is scoped to, any of which will do. */
  scope: readonly string[]
  /** The record's own limits. */
  when: When | undefined
  /** The things the record says go on the host. */
  things: readonly string[]
  /** How surely it applies to what the page is of. */
  applies: Applies
}

/**
 * What a table shows of where a record applies. Browsing a whole item gives no verdict, only the condition; a narrowed page says "Yes" where the answer is settled,
 * and what is still needed or not known where it is not.
 */
export function fitting(model: Model, { at, scope, when, things, applies }: Readonly<Fitting>): Phrase {
  const page = model.nodes.get(at)
  const narrowed = page?.owner !== undefined
  const host = ownerOf(model, at)
  const settled = (path: string): boolean => (path === host && page?.type === "item") || (narrowed && applicability(model, [path], at) === "yes")
  const { paths: required, limits } = demanded(model, host, things)
  const conditions = [when, ...limits].filter((each) => each !== undefined)
  const listedPaths = conditions.flatMap((each) => (Array.isArray(each) ? each.filter((entry) => typeof entry === "string") : []))
  const open = [...new Set([...scope, ...listedPaths, ...required])].filter((path) => !settled(path))
  if (narrowed && applies === "yes" && required.every((path) => settled(path))) return ["Yes"]
  const groups = [...Map.groupBy(open, (path) => group(model, path)).values()]
  const hosts = groups.filter((same) => same.every((path) => isHost(model, path) && model.nodes.get(path)?.owner === undefined))
  const hosted = groups.filter((same) => same.every((path) => made(model, host, path)))
  const others = groups.filter((same) => !hosted.includes(same) && !hosts.includes(same))
  const rest = conditions.flatMap((each): Phrase[] => {
    if (!Array.isArray(each)) return [phrase(model, each)]

    return each.filter((entry) => typeof entry !== "string").map((entry) => phrase(model, entry))
  })
  const named = (same: readonly string[]): Phrase => joined(same.map((path) => phrase(model, path)), " or ")
  const own = hosted.map((same) => named(same))
  const needs: Phrase[] = others.map((same) => ["Needs ", ...joined(same.map((path) => needed(model, path)), " or ")])
  const parts = [...hosts.map((same) => named(same)), ...own, ...rest, ...needs]
  const only: Phrase = own.length === 1 && parts.length === 1 ? [" only"] : []
  const words = [...joined(parts, ", "), ...only]
  if (words.length > 0) return words
  if (!narrowed) return ["All variants"]
  // Nothing to state, and not settled: what the unit's facts are silent on is why.
  const unknown = unestablished(model, page, open)

  return [unknown.length === 0 ? "Not established" : `${unknown.join(" and ")} not established`]
}
