import { range, type When } from "./definitions.ts"
import { listed, positionsTaken, rulesOf } from "./exclusion.ts"
import type { Edge, Model, Node } from "./model.ts"
import { isObject } from "./is-object.ts"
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

/** A thing that must be had: by its code where its kind says what to call one, and otherwise by its name. */
function needed(model: Model, path: string): Phrase {
  const node = model.nodes.get(path)
  const code = node?.data.code
  const word = model.kinds.get(node?.kind ?? "")?.codeWord
  if (word !== undefined && typeof code === "string") return [`${word} `, { text: code, link: `/${path}` }]

  return phrase(model, path)
}

interface Demands {
  /** Things required outright. */
  required: string[]
  /** Things required only where a condition not yet settled holds. */
  where: { path: string; when: When }[]
  /** For each limited thing, its limits, any of which will do. */
  limits: When[][]
}

/** What the things in a row require on this host, and what they are limited to there. */
function demanded(model: Model, { at, host, things }: Readonly<{ at: string; host: string; things: readonly string[] }>): Demands {
  const { requires, only } = rulesOf(model)
  const objects = (edge: Edge): string[] => edge.roles[model.relations.get(edge.relation)?.object ?? ""] ?? []
  const required: string[] = []
  const where: Demands["where"] = []
  for (const edge of things.flatMap((thing) => requires.get(thing) ?? [])) {
    const { when } = edge
    const holds = when === undefined ? "yes" : applicability(model, when, at)
    for (const path of objects(edge)) {
      if (holds === "yes") required.push(path)
      else if (holds === "depends" && when !== undefined) where.push({ path, when })
    }
  }
  const limits = things.map((thing) => (only.get(thing) ?? []).flatMap((edge) => (objects(edge).includes(host) && edge.when !== undefined ? [edge.when] : []))).filter((each) => each.length > 0)

  return { required: [...new Set(required)], where, limits }
}

/** The names of the dimensions and positions that the paths ask about and a configuration says nothing of. */
function unestablished(model: Model, unit: Node, paths: readonly string[]): string[] {
  const host = unit.owner ?? unit.id
  const has = listed(unit)
  const kind = model.kinds.get(model.nodes.get(host)?.kind ?? "")
  const said = new Set(has.flatMap((path) => [model.nodes.get(path)?.dimension ?? "", ...positionsTaken(model, path)]))
  const missing = paths.flatMap((path) => {
    const node = model.nodes.get(path)
    if (node?.owner === host && node.dimension !== undefined) return said.has(node.dimension) ? [] : [kind?.dimensions?.[node.dimension]?.name ?? node.dimension]

    return positionsTaken(model, path).flatMap((position) => (configuredPositions(model, host).has(position) && !said.has(position) ? [kind?.positions?.[position]?.name ?? position] : []))
  })

  return [...new Set(missing)]
}

/** The paths as words on a page of a thing that is not a host: each host with its own limits, any of the hosts. */
function byHost(model: Model, paths: readonly string[]): Phrase[] {
  const hosts = Map.groupBy([...new Set(paths)], (path) => ownerOf(model, path))
  const each = [...hosts].map(([host, own]): Phrase => {
    const limits = own.filter((path) => path !== host)
    const groups = [...Map.groupBy(limits, (path) => group(model, path)).values()].map((same) => alternatives(model, same))

    return joined([phrase(model, host), ...groups], ", ")
  })

  return each.length === 0 ? [] : [joined(each, " or ")]
}

/** Any of the paths, naming each name once. */
function alternatives(model: Model, paths: readonly string[]): Phrase {
  return joined([...new Map(paths.map((path) => [model.nodes.get(path)?.name ?? path, phrase(model, path)])).values()], " or ")
}

/** Paths as words: alternatives joined with "or", what the host is made of before what is needed besides. */
function described(model: Model, host: string, paths: readonly string[]): { made: Phrase[]; needs: Phrase[] } {
  if (host !== "" && !isHost(model, host)) {
    const ofHosts = paths.filter((path) => isHost(model, path))

    return { made: byHost(model, ofHosts), needs: described(model, "", paths.filter((path) => !ofHosts.includes(path))).needs }
  }
  const groups = [...Map.groupBy([...new Set(paths)], (path) => group(model, path)).values()]
  const hosted = groups.filter((same) => same.every((path) => made(model, host, path)))

  return {
    made: hosted.map((same) => alternatives(model, same)),
    needs: groups.filter((same) => !hosted.includes(same)).map((same) => ["Needs ", ...joined(same.map((path) => needed(model, path)), " or ")]),
  }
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
  /** Whether the statement is only ever given with its conditions. */
  conditionOnly: boolean
}

/**
 * What a table shows of where a record applies. Browsing a whole item gives no verdict, only the condition; a narrowed page says "Yes" where the answer is settled,
 * and what is still needed or not known where it is not.
 */
export function fitting(model: Model, { at, scope, when, things, applies, conditionOnly }: Readonly<Fitting>): Phrase {
  const page = model.nodes.get(at)
  const narrowed = page?.owner !== undefined
  const host = ownerOf(model, at)
  const onHost = isHost(model, host)
  const settled = (path: string): boolean => (path === host && page?.type === "item") || (narrowed && applicability(model, [path], at) === "yes")
  // A page about one host says nothing of the others a record covers.
  const elsewhere = (path: string): boolean => onHost && isHost(model, path) && ownerOf(model, path) !== host
  const open = (paths: readonly string[]): string[] => paths.filter((path) => !settled(path) && !elsewhere(path))
  // Paths in one group are a choice of one, so meeting any of them meets the whole choice.
  const unmet = (paths: readonly string[]): string[] => {
    const met = new Set(paths.filter((path) => settled(path)).map((path) => group(model, path)))

    return open(paths).filter((path) => !met.has(group(model, path)))
  }
  const strings = (condition: When): string[] => (Array.isArray(condition) ? condition.filter((entry) => typeof entry === "string") : [])
  const rest = (condition: When): Phrase[] => (Array.isArray(condition) ? condition.filter((entry) => typeof entry !== "string").map((entry) => phrase(model, entry)) : [phrase(model, condition)])
  const all = (stated: ReturnType<typeof described>, others: readonly Phrase[]): Phrase[] => [...stated.made, ...others, ...stated.needs]

  const { required, where, limits } = demanded(model, { at, host, things })
  if (narrowed && !conditionOnly && applies === "yes" && where.length === 0 && required.every((path) => settled(path))) return ["Yes"]

  const single = limits.flatMap((each) => (each.length === 1 ? each : []))
  const conditions = [when, ...single].filter((each) => each !== undefined)
  const scoped = scope.includes(host) ? [] : scope
  const listedPaths = [...unmet(scoped), ...conditions.flatMap((each) => unmet(strings(each))), ...open(required)]
  const own = described(model, host, listedPaths)
  const choices = limits
    .filter((each) => each.length > 1)
    .map((each) => each.map((limit) => joined([...all(described(model, host, unmet(strings(limit))), rest(limit))], ", ")))
    // A limit that asks nothing more is met, and so is the choice it is one of.
    .filter((each) => each.every((words) => words.length > 0))
    .map((each) => joined(each, " or "))
  const sometimes = where.filter(({ path }) => !settled(path)).map(({ path, when: condition }): Phrase => ["Needs ", ...needed(model, path), " where ", ...phrase(model, condition)])
  const parts = [...all(own, [...conditions.flatMap((each) => rest(each)), ...choices]), ...sometimes]
  const only: Phrase = own.made.length === 1 && parts.length === 1 ? [" only"] : []
  const words = parts.length === 0 ? [] : [...joined(parts, ", "), ...only]
  // A configuration that is silent on what the record asks about says so.
  const unknown = page?.type === "configuration" ? unestablished(model, page, listedPaths) : []
  const missing: Phrase = unknown.length === 0 ? [] : [`${unknown.join(" and ")} not established`]
  const stated = joined(
    [words, missing].filter((each) => each.length > 0),
    "; ",
  )
  if (stated.length > 0) return stated

  return [narrowed && !(conditionOnly && applies === "yes") ? "Not established" : "No limit recorded"]
}
