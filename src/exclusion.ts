import type { When } from "./definitions.ts"
import type { Edge, Model, Node } from "./model.ts"

type Truth = "yes" | "no" | "depends"

/** One way a thing can be: what it certainly has, and the dimension values it may have one of. */
export interface World {
  /** The host it is a way of, where it is one. */
  host: string | undefined
  has: ReadonlySet<string>
  either: ReadonlySet<string>
}

/** Why two things cannot be had together. */
export type Reason =
  | { type: "position"; kind: string; position: string; takers: string[] }
  | { type: "excludes"; first: string; second: string }
  | { type: "replaces"; part: string; replaced: string }
  | { type: "dimension"; values: string[] }
  | { type: "only"; thing: string; when: When[]; because: Reason | undefined }

/** A reason, with the chain of requirements that leads from the thing asked about to what it concerns. */
export interface Conflict {
  chain: [string, string][]
  reason: Reason
}

/** Whether a condition holds in a world, where `checking` names the things whose limits are being decided, so that two limits naming each other do not loop. */
export type Decide = (when: When, world: World, checking: ReadonlySet<string>) => { truth: Truth; because: Reason | undefined }

interface Rules {
  requires: Map<string, Edge[]>
  excludes: Map<string, Edge[]>
  only: Map<string, Edge[]>
  placed: Map<string, Edge[]>
  /** The hosts anything is recorded on, by thing. */
  hosts: Map<string, Set<string>>
}

const indexes = new WeakMap<Model, Rules>()

const values = (edge: Edge, role: string | undefined): string[] => edge.roles[role ?? ""] ?? []

/** Whether a claim of a "places" relation says the thing does go there, such as one whose result is not a failure. */
export function places(model: Model, edge: Edge): boolean {
  const effect = model.relations.get(edge.relation)?.effect
  if (effect?.type !== "places") return false

  return Object.entries(effect.where ?? {}).every(([attribute, allowed]) => allowed.some((value) => model.nodes.get(edge.source)?.data[attribute] === value))
}

function add<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key)
  if (list === undefined) map.set(key, [value])
  else list.push(value)
}

/** What the relationships say about exclusion, looked up by thing once for each model. */
export function rulesOf(model: Model): Rules {
  const found = indexes.get(model)
  if (found !== undefined) return found
  const rules: Rules = { requires: new Map(), excludes: new Map(), only: new Map(), placed: new Map(), hosts: new Map() }
  indexes.set(model, rules)
  const recorded = (thing: string, host: string): void => {
    const hosts = rules.hosts.get(thing) ?? new Set<string>()
    rules.hosts.set(thing, hosts.add(host))
  }
  for (const edge of model.edges) {
    const relation = model.relations.get(edge.relation)
    const effect = relation?.effect
    if (relation === undefined || effect === undefined) continue
    const subjects = values(edge, relation.subject)
    const objects = values(edge, relation.object)
    for (const subject of subjects) {
      if (effect.type === "requires") add(rules.requires, subject, edge)
      if (effect.type === "excludes") for (const each of new Set([subject, ...objects])) add(rules.excludes, each, edge)
      if (effect.type === "only") add(rules.only, subject, edge)
      if (effect.type === "places" && places(model, edge)) {
        add(rules.placed, subject, edge)
        for (const replaced of values(edge, effect.replaces)) add(rules.placed, replaced, edge)
      }
      if (effect.type === "only" || effect.type === "places" || effect.type === "records") for (const host of objects) recorded(subject, host)
    }
  }
  for (const node of model.nodes.values()) {
    if (node.type !== "configuration" || node.owner === undefined) continue
    for (const member of listed(node)) recorded(member, node.owner)
  }

  return rules
}

/** What a configuration lists, as the paths it names. */
export function listed(configuration: Node): string[] {
  const of: unknown = configuration.data.of

  return (Array.isArray(of) ? of : [of]).filter((path) => typeof path === "string")
}

const strings = (value: unknown): string[] | undefined => (Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : undefined)

/** The positions a thing takes on a host: what a claim placing it there says, else what it says itself, else what its kind does. */
export function positionsTaken(model: Model, thing: string, { host, applies = () => true }: Readonly<{ host?: string | undefined; applies?: (edge: Edge) => boolean }> = {}): string[] {
  const node = model.nodes.get(thing)
  if (node?.type !== "item") return []
  const stated = (rulesOf(model).placed.get(thing) ?? []).flatMap((edge) => {
    const relation = model.relations.get(edge.relation)
    const here = host !== undefined && values(edge, relation?.object).includes(host) && values(edge, relation?.subject).includes(thing)

    return here && applies(edge) ? (strings(model.nodes.get(edge.source)?.data.occupies) ?? []) : []
  })

  return stated.length > 0 ? [...new Set(stated)] : (strings(node.data.occupies) ?? model.kinds.get(node.kind ?? "")?.occupies ?? [])
}

/** How conditions are decided, and the things and claims already being decided. */
export interface Deciding {
  decide: Decide
  checking?: ReadonlySet<string>
}

/** Whether an edge's "when" holds. A condition that leads back to itself is not taken to hold, so that two cannot loop. */
function holding(world: World, decide: Decide, checking: ReadonlySet<string>): (edge: Edge) => boolean {
  return (edge) => edge.when === undefined || (!checking.has(edge.source) && decide(edge.when, world, new Set([...checking, edge.source])).truth === "yes")
}

/** Everything that having `things` means having, each with the requirements that lead to it. */
function closure(model: Model, world: World, things: readonly string[], { decide, checking = new Set() }: Deciding): Map<string, [string, string][]> {
  const found = new Map<string, [string, string][]>(things.map((thing) => [thing, []]))
  const holds = holding(world, decide, checking)
  // A map's iteration also visits what is added to it on the way.
  for (const [thing, chain] of found) {
    for (const edge of rulesOf(model).requires.get(thing) ?? []) {
      const relation = model.relations.get(edge.relation)
      if (!holds(edge)) continue
      for (const needed of values(edge, relation?.object)) {
        if (!found.has(needed)) found.set(needed, [...chain, [thing, needed]])
      }
    }
  }

  return found
}

/**
 * The first reason `added` cannot be had in `world`, or undefined when nothing says so.
 * Only reasons that involve what `added` brings are given: what the world already holds is checked when records are loaded.
 */
export function conflict(model: Model, world: World, added: readonly string[], { decide, checking = new Set() }: Deciding): Conflict | undefined {
  const brought = closure(model, world, added, { decide, checking })
  const all = new Set([...closure(model, world, [...world.has], { decide, checking }).keys(), ...brought.keys()])
  const holds = holding(world, decide, checking)
  const rules = rulesOf(model)

  for (const [thing, chain] of brought) {
    const node = model.nodes.get(thing)
    if (node?.dimension !== undefined) {
      const rival = [...all].find((other) => other !== thing && model.nodes.get(other)?.owner === node.owner && model.nodes.get(other)?.dimension === node.dimension)
      if (rival !== undefined) return { chain, reason: { type: "dimension", values: [thing, rival] } }
    }
    for (const edge of rules.excludes.get(thing) ?? []) {
      const relation = model.relations.get(edge.relation)
      const ends = [...values(edge, relation?.subject), ...values(edge, relation?.object)]
      const other = ends.find((each) => each !== thing && all.has(each))
      if (other !== undefined && holds(edge)) return { chain, reason: { type: "excludes", first: thing, second: other } }
    }
    for (const edge of rules.placed.get(thing) ?? []) {
      const relation = model.relations.get(edge.relation)
      const effect = relation?.effect
      if (effect?.type !== "places" || (world.host !== undefined && !values(edge, relation?.object).includes(world.host))) continue
      for (const part of values(edge, relation?.subject)) {
        const replaced = values(edge, effect.replaces).find((each) => all.has(each) && (part === thing || each === thing))
        if (replaced !== undefined && all.has(part) && holds(edge)) return { chain, reason: { type: "replaces", part, replaced } }
      }
    }
  }

  return overfilled(model, world, { all, brought, holds }) ?? limited(model, world, { all, brought, decide, checking })
}

interface Had {
  all: ReadonlySet<string>
  brought: ReadonlyMap<string, [string, string][]>
}

/** A position more things take than it holds. Of no host in particular, it must be so on every host they are recorded on. */
function overfilled(model: Model, world: World, { all, brought, holds }: Readonly<Had & { holds: (edge: Edge) => boolean }>): Conflict | undefined {
  const recorded = [...brought.keys()].flatMap((thing) => [...(rulesOf(model).hosts.get(thing) ?? [])])
  const hosts = world.host === undefined && recorded.length > 0 ? [...new Set(recorded)] : [world.host]
  const found = hosts.map((host) => overfilledOn(model, host, { all, brought, holds }))

  return found.every((each) => each !== undefined) ? found[0] : undefined
}

function overfilledOn(model: Model, host: string | undefined, { all, brought, holds }: Readonly<Had & { holds: (edge: Edge) => boolean }>): Conflict | undefined {
  const taken = new Map<string, string[]>()
  for (const thing of all) for (const position of positionsTaken(model, thing, { host, applies: holds })) add(taken, position, thing)
  const hostKind = model.nodes.get(host ?? "")?.kind
  // With no host known, a position must be overfilled on every kind of host that has it.
  const kinds = hostKind !== undefined && model.kinds.get(hostKind)?.host === true ? [hostKind] : [...model.kinds].flatMap(([id, kind]) => (kind.host === true ? [id] : []))
  for (const [position, takers] of taken) {
    const added = takers.find((thing) => brought.has(thing))
    if (added === undefined) continue
    const declaring = kinds.flatMap((kind) => {
      const positions = model.kinds.get(kind)?.positions
      const declared = positions !== undefined && Object.hasOwn(positions, position) ? positions[position] : undefined

      return declared === undefined ? [] : [{ kind, holds: declared.holds }]
    })
    const [first] = declaring
    if (first !== undefined && declaring.every((each) => takers.length > each.holds)) return { chain: brought.get(added) ?? [], reason: { type: "position", kind: first.kind, position, takers } }
  }

  return undefined
}

/** A thing limited to conditions of which none can hold beside everything else. */
function limited(model: Model, world: World, { all, brought, decide, checking }: Readonly<Had & { decide: Decide; checking: ReadonlySet<string> }>): Conflict | undefined {
  const together: World = { ...world, has: all }
  for (const thing of all) {
    if (checking.has(thing)) continue
    const edges = (rulesOf(model).only.get(thing) ?? []).filter((edge) => world.host === undefined || values(edge, model.relations.get(edge.relation)?.object).includes(world.host))
    if (edges.length === 0) continue
    const decided = edges.map((edge) => ({ when: edge.when, ...decide(edge.when ?? [], together, new Set([...checking, thing])) }))
    // Several limits are alternatives: one that may hold is enough.
    if (decided.some(({ truth }) => truth !== "no")) continue
    const chain = brought.get(thing) ?? brought.values().next().value ?? []

    return { chain, reason: { type: "only", thing, when: decided.flatMap(({ when }) => (when === undefined ? [] : [when])), because: decided.find(({ because }) => because !== undefined)?.because } }
  }

  return undefined
}

/** Whether having `thing` in the world rests on a limit that what is known does not settle. */
export function undecided(model: Model, world: World, thing: string, { decide }: Deciding): boolean {
  const brought = closure(model, world, [thing], { decide })
  const together: World = { ...world, has: new Set([...world.has, ...brought.keys()]) }

  return [...brought.keys()].some((each) => {
    const edges = (rulesOf(model).only.get(each) ?? []).filter((edge) => world.host === undefined || values(edge, model.relations.get(edge.relation)?.object).includes(world.host))

    return edges.length > 0 && !edges.some((edge) => decide(edge.when ?? [], together, new Set([each])).truth === "yes")
  })
}
