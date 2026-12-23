import { type ComputedValue, createSyncEvaluator, type PredicateNode, type SyncResolvers } from "trilean"
import { conflict, type Decide, listed, positionsTaken, type Reason, type World } from "./exclusion.ts"
import { identifier, type Kind, period, type Range, type When } from "./definitions.ts"
import type { Model, Node } from "./model.ts"
import { isObject } from "./is-object.ts"

export type Applies = "yes" | "no" | "depends"

const present = (path: string): PredicateNode => ({ kind: "compare", op: "eq", left: { kind: "reference", key: path }, right: { kind: "booleanLiteral", value: true } })

const join = (kind: "and" | "or", operands: readonly PredicateNode[]): PredicateNode => {
  const [first, ...rest] = operands
  if (first === undefined) throw new Error("a condition needs at least one path")

  return rest.reduce<PredicateNode>((left, right) => ({ kind, left, right }), first)
}

/** Every path a predicate names. */
function leaves(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((entry: unknown) => leaves(entry))
  if (!isObject(value)) return []
  if (value.kind === "reference" && typeof value.key === "string") return [value.key]

  return Object.values(value).flatMap((entry) => leaves(entry))
}

export function paths(when: When): string[] {
  return [...new Set(Array.isArray(when) ? when.map((entry) => (typeof entry === "string" ? entry : entry.of)) : leaves(when))]
}

type Vocabulary = Readonly<{ nodes: ReadonlyMap<string, Node>; kinds: ReadonlyMap<string, Kind> }>

/** The paths a condition can require: those it names other than under an odd number of "not". */
export function requiredPaths(when: When): string[] {
  if (Array.isArray(when)) return paths(when)
  const walk = (value: unknown, negated: boolean): string[] => {
    if (Array.isArray(value)) return value.flatMap((entry: unknown) => walk(entry, negated))
    if (!isObject(value)) return []
    if (value.kind === "reference" && typeof value.key === "string") return negated ? [] : [value.key]

    return Object.values(value).flatMap((entry) => walk(entry, value.kind === "not" ? !negated : negated))
  }

  return [...new Set(walk(when, false))]
}

/** What each unit of an item has of its own, when `path` is "<item>/<measure>" and the item's kind declares it. */
export function measureOf(model: Vocabulary, path: string): { owner: string; name: string; type: "date" | "serial" | "number" } | undefined {
  const at = path.lastIndexOf("/")
  const owner = path.slice(0, at)
  const kind = model.kinds.get(model.nodes.get(owner)?.kind ?? "")
  const key = path.slice(at + 1)
  const found = kind?.measures !== undefined && Object.hasOwn(kind.measures, key) ? kind.measures[key] : undefined

  return found === undefined ? undefined : { owner, ...found }
}

/** What a named path stands for: a measure is its item's, anything else itself. */
export function anchorOf(model: Vocabulary, path: string): string {
  return measureOf(model, path)?.owner ?? path
}

const monthsInYear = 12

/** The first or last instant of a date known to the year, month or day. */
function instant(date: string, end: boolean): string {
  const [year = 0, month, day] = date.split("-").map(Number)
  const at = end ? new Date(Date.UTC(year, month === undefined ? monthsInYear : month - 1 + (day === undefined ? 1 : 0), day === undefined ? 1 : day + 1, 0, 0, 0, -1)) : new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1))

  return at.toISOString()
}

const radix = 36
/** An identifier of one length as a number, in the order digits then letters. */
const ordinal = (value: string): number => Number.parseInt(value, radix)

/** Throws when a range does not suit the measure it bounds. */
export function checkRange(model: Model, { of, from, to }: Readonly<Range>): void {
  const measure = measureOf(model, of)
  if (measure === undefined) throw new Error(`unknown measure ${of}`)
  const bounds = [from, to].filter((value) => value !== undefined)
  const suits = { date: (value: unknown) => period.safeParse(value).success, serial: (value: unknown) => identifier.safeParse(value).success, number: (value: unknown) => typeof value === "number" }[measure.type]
  if (!bounds.every((value) => suits(value))) throw new Error(`${of} is a ${measure.type}, so its range is of ${measure.type}s`)
  if (from === undefined || to === undefined) return
  if (measure.type === "serial" && String(from).length !== String(to).length) throw new Error(`the ends of a range of ${of} have one length`)
  const reversed = { date: () => instant(String(from), false) > instant(String(to), true), serial: () => ordinal(String(from)) > ordinal(String(to)), number: () => from > to }[measure.type]
  if (reversed()) throw new Error(`the range of ${of} ends before it starts`)
}

/** Identifiers only compare with others of their length, so a range names the length in the key it reads. */
const lengthMark = "#"

/** A range as comparisons of its measure, which holds of nothing but its item. */
function within(model: Model, { of, from, to }: Readonly<Range>): PredicateNode {
  const measure = measureOf(model, of)
  if (measure === undefined) throw new Error(`unknown measure ${of}`)
  const sides = [
    { value: from, op: "gte", end: false },
    { value: to, op: "lte", end: true },
  ] as const

  return join("and", [
    present(measure.owner),
    ...sides.flatMap(({ value, op, end }): PredicateNode[] => {
      if (value === undefined) return []
      if (measure.type === "date") return [{ kind: "compare", op, left: { kind: "reference", key: of }, right: { kind: "instantLiteral", value: instant(String(value), end) } }]
      const serial = measure.type === "serial"
      const key = serial ? `${of}${lengthMark}${String(String(value).length)}` : of

      return [{ kind: "compare", op, left: { kind: "reference", key }, right: { kind: "numberLiteral", value: serial ? ordinal(String(value)) : Number(value) } }]
    }),
  ])
}

/** The thing a path belongs to: the item of a dimension value or configuration, and otherwise itself. */
export function ownerOf(model: Model, path: string): string {
  return model.nodes.get(path)?.owner ?? anchorOf(model, path)
}

/** Whether things are fitted to the node's item. */
export function isHost(model: Model, id: string): boolean {
  const kind = model.nodes.get(ownerOf(model, id))?.kind

  return kind !== undefined && model.kinds.get(kind)?.host === true
}

const grouped = <T>(entries: readonly T[], key: (entry: T) => string): T[][] => [...Map.groupBy(entries, key).values()]

/** Paths in one dimension of one thing, or items that take the same positions, are alternatives; other things are each needed. */
export function group(model: Model, path: string): string {
  const node = model.nodes.get(path)

  if (measureOf(model, path) !== undefined) return path

  if (node?.dimension !== undefined) return `${node.owner ?? ""}/${node.dimension}`
  const taken = positionsTaken(model, path)
  if (taken.length > 0) return `positions/${[...taken].sort().join("+")}`

  // Items that take no position are alternatives only within their kind, as a list of options or codes means any of them.
  return node?.kind ?? node?.type ?? path
}

/**
 * A list of paths and ranges as a predicate: any of within a dimension or measure and all of across them. Several hosts are alternatives, each with its own dimensions.
 */
export function predicate(model: Model, when: When): PredicateNode {
  if (!Array.isArray(when)) return when
  const entries = when.map((entry) => (typeof entry === "string" ? { path: entry, leaf: present(entry) } : { path: entry.of, leaf: within(model, entry) }))
  type Entry = (typeof entries)[number]
  const across = (list: readonly Entry[]): PredicateNode =>
    join(
      "and",
      grouped(list, ({ path }) => group(model, path)).map((same) =>
        join(
          "or",
          same.map(({ leaf }) => leaf),
        ),
      ),
    )
  const hosted = entries.filter(({ path }) => isHost(model, path))
  const hosts = grouped(hosted, ({ path }) => ownerOf(model, path)).map((own) => across(own))
  const others = entries.filter(({ path }) => !isHost(model, path))
  const parts = [...(hosts.length === 0 ? [] : [join("or", hosts)]), ...(others.length === 0 ? [] : [across(others)])]

  return join("and", parts)
}

const configurations = new WeakMap<Model, Map<string | undefined, Node[]>>()

/** Grouped once for each model, which must not change afterwards: this is asked of every statement on every page. */
function configurationsOf(model: Model, owner: string): Node[] {
  let grouping = configurations.get(model)
  if (grouping === undefined) {
    grouping = Map.groupBy(
      [...model.nodes.values()].filter((node) => node.type === "configuration"),
      (node) => node.owner,
    )
    configurations.set(model, grouping)
  }

  return grouping.get(owner) ?? []
}

/** Whether the configuration can be what `at` names: it does not give that dimension only other values. */
function allows(model: Model, configuration: Node, at: Node): boolean {
  if (at.type === "configuration") return configuration.id === at.id
  if (at.dimension === undefined) return true
  const named = listed(configuration).filter((path) => model.nodes.get(path)?.dimension === at.dimension && model.nodes.get(path)?.owner === at.owner)

  return named.length === 0 || named.includes(at.id)
}

/** The ways the thing at `at` can be, each a listed configuration, or an open one when the list says nothing or not everything. */
export function worlds(model: Model, at: string): World[] {
  const node = model.nodes.get(at)
  if (node === undefined) throw new Error(`unknown reference ${at}`)
  const owner = ownerOf(model, at)
  const host = isHost(model, at) ? owner : undefined
  const base = [owner, at]
  const consistent = configurationsOf(model, owner).filter((configuration) => allows(model, configuration, node))
  const listedWorlds = consistent.map((configuration): World => {
    const has = new Set(base)
    const either = new Set<string>()
    for (const same of grouped(listed(configuration), (path) => (model.nodes.get(path)?.dimension === undefined ? path : group(model, path)))) {
      const fixed = node.dimension !== undefined && same.some((path) => model.nodes.get(path)?.dimension === node.dimension && model.nodes.get(path)?.owner === node.owner)
      // Several values of one dimension are alternatives, unless `at` already says which.
      if (same.length > 1 && !fixed) for (const path of same) either.add(path)
      else if (!fixed) for (const path of same) has.add(path)
    }
    has.add(configuration.id)

    return { host, has, either }
  })
  const partial = model.nodes.get(owner)?.data.configurationsPartial === true && node.type !== "configuration"

  return listedWorlds.length === 0 || partial ? [...listedWorlds, { host, has: new Set(base), either: new Set() }] : listedWorlds
}

/** Whether a world has `path`, or undefined when it does not say, with why it cannot where that is so. */
function holds(model: Model, world: World, path: string, checking: ReadonlySet<string>): { value: boolean | undefined; because?: Reason | undefined } {
  if (world.has.has(path)) return { value: true }
  if (world.either.has(path)) return { value: undefined }
  const node = model.nodes.get(path)
  if (node === undefined) return { value: undefined }
  if (node.dimension !== undefined) {
    const rival = [...world.has, ...world.either].find((other) => model.nodes.get(other)?.owner === node.owner && model.nodes.get(other)?.dimension === node.dimension)
    if (rival !== undefined) return { value: false, because: { type: "dimension", values: [path, rival] } }
  }
  if (node.owner !== undefined) {
    const owner = holds(model, world, node.owner, checking)
    if (owner.value === false) return owner
  }
  // A way of being is of one host, so it is of that one, whether or not it lists it, and of no other.
  if (node.type === "item" && isHost(model, path)) return { value: world.host === undefined ? undefined : path === world.host }
  const found = conflict(model, world, [path], { decide: decider(model), checking })

  return found === undefined ? { value: undefined } : { value: false, because: found.reason }
}

/** What is known of one unit, by measure path: a date as "2010-03-01", a serial as text, a number. */
export type Facts = Readonly<Record<string, number | string>>

/** The value a predicate reads of a measure, or nothing when it is not known. */
function measured(model: Model, key: string, facts: Facts): ComputedValue | undefined {
  const [path = "", length] = key.split(lengthMark)
  const measure = measureOf(model, path)
  const value = Object.hasOwn(facts, path) ? facts[path] : undefined
  if (measure === undefined || value === undefined) return undefined
  if (measure.type === "date") return { kind: "instant", value: instant(String(value), false) }
  if (measure.type === "number") return { kind: "number", value: Number(value) }
  if (length === undefined) return { kind: "text", value: String(value) }

  return String(value).length === Number(length) ? { kind: "number", value: ordinal(String(value)) } : undefined
}

function evaluate(model: Model, condition: PredicateNode, world: World, { facts = {}, checking = new Set<string>() }: Readonly<{ facts?: Facts; checking?: ReadonlySet<string> }>): { truth: Applies; because: Reason | undefined } {
  let because: Reason | undefined
  const resolvers: SyncResolvers = {
    resolveValue: (key) => {
      if (typeof key !== "string") return { found: false }
      const fact = measured(model, key, facts)
      if (fact !== undefined) return { found: true, value: fact }
      const held = holds(model, world, key, checking)
      because ??= held.because

      return held.value === undefined ? { found: false } : { found: true, value: { kind: "boolean", value: held.value } }
    },
    resolveLookup: () => ({ found: false }),
    resolveCollection: () => [],
  }
  const found = createSyncEvaluator({}).evaluatePredicate(condition, {}, resolvers)
  if (found.status !== "definite") return { truth: "depends", because: undefined }

  return found.value ? { truth: "yes", because: undefined } : { truth: "no", because }
}

type Decision = ReturnType<typeof evaluate>

const decisions = new WeakMap<World, Map<Exclude<When, string>, Map<string, Decision>>>()

/**
 * How the exclusion rules ask whether a condition of theirs holds. An answer depends only on the model, the condition, the world and what is already being decided,
 * and the rules ask the same question of one world many times over, so each is worked out once. A world must not change after it is first asked about.
 */
export function decider(model: Model): Decide {
  return (when, world, checking) => {
    if (Array.isArray(when) && when.length === 0) return { truth: "yes", because: undefined }
    const asked = decisions.get(world) ?? new Map<Exclude<When, string>, Map<string, Decision>>()
    decisions.set(world, asked)
    const answered = asked.get(when) ?? new Map<string, Decision>()
    asked.set(when, answered)
    const key = JSON.stringify([...checking].sort())
    const found = answered.get(key) ?? evaluate(model, predicate(model, when), world, { checking })
    answered.set(key, found)

    return found
  }
}

/** Whether a condition can hold in one way of being, with `added` had there too. */
export function inWorld(model: Model, when: When, world: World, added: readonly string[] = []): Applies {
  return evaluate(model, predicate(model, when), { ...world, has: new Set([...world.has, ...added]) }, {}).truth
}

/** Whether something limited by `when` applies to the thing at `at`: "depends" when what is known does not settle it. */
export function applicability(model: Model, when: When, at: string, facts: Facts = {}): Applies {
  const condition = predicate(model, when)
  const found = new Set(worlds(model, at).map((world) => evaluate(model, condition, world, { facts }).truth))
  const [only] = found

  return found.size === 1 && only !== undefined ? only : "depends"
}

/** The names of the host's dimensions that `when` says nothing about. */
export function notStated(model: Model, when: When, host: string): string[] {
  const owner = ownerOf(model, host)
  const kind = model.kinds.get(model.nodes.get(owner)?.kind ?? "")
  const stated = paths(when).flatMap((path) => {
    const node = model.nodes.get(path)

    return node?.type === "configuration" ? listed(node) : [path]
  })
  const dimensions = new Set(stated.flatMap((path) => (model.nodes.get(path)?.owner === owner ? [model.nodes.get(path)?.dimension] : [])))

  return Object.entries(kind?.dimensions ?? {}).flatMap(([key, { name }]) => (dimensions.has(key) ? [] : [name]))
}
