import { when as whenSchema } from "./definitions.ts"
import { conflict, type Conflict, listed, places } from "./exclusion.ts"
import type { Model, Node } from "./model.ts"
import { isObject } from "./is-object.ts"
import { anchorOf, decider, inWorld, isHost, ownerOf, paths, predicate, worlds } from "./when.ts"

const fail = (model: Model, source: string, message: string): never => {
  throw new Error(`${model.where(source)}: ${message}`)
}

/** A reason in the names of data, for someone fixing a record. */
function described(model: Model, { chain, reason }: Conflict): string {
  const steps = chain.map(([from, to]) => `${from} requires ${to}; `).join("")
  if (reason.type === "position") return `${steps}${reason.takers.join(" and ")} overfill the ${model.kinds.get(reason.kind)?.positions?.[reason.position]?.name ?? reason.position} position`
  if (reason.type === "excludes") return `${steps}${reason.first} is incompatible with ${reason.second}`
  if (reason.type === "replaces") return `${steps}${reason.part} replaces ${reason.replaced}`
  if (reason.type === "dimension") return `${steps}${reason.values.join(" and ")} are alternatives`

  return `${steps}${reason.thing} is limited to what cannot be had here${reason.because === undefined ? "" : `: ${described(model, { chain: [], reason: reason.because })}`}`
}

/** A position named by a kind, item or claim is declared by a host kind, and by the claim's own host where there is one. */
function checkPositions(model: Model): void {
  const declared = new Set([...model.kinds.values()].flatMap((kind) => Object.keys(kind.positions ?? {})))
  const check = (source: string, named: unknown, within: ReadonlySet<string>): void => {
    for (const position of Array.isArray(named) ? named : []) {
      if (typeof position === "string" && !within.has(position)) fail(model, source, `no host has a position ${position}`)
    }
  }
  for (const [id, kind] of model.kinds) {
    if (kind.positions !== undefined && kind.host !== true) fail(model, id, `${id} has positions and is not a host`)
    check(id, kind.occupies, declared)
  }
  for (const node of model.records.values()) if (node.type === "item") check(node.id, node.data.occupies, declared)
  for (const edge of model.edges) {
    const relation = model.relations.get(edge.relation)
    if (relation?.effect?.type !== "places") continue
    const hosts = edge.roles[relation.object] ?? []
    const within = new Set(hosts.flatMap((host) => Object.keys(model.kinds.get(model.nodes.get(host)?.kind ?? "")?.positions ?? {})))
    check(edge.source, model.nodes.get(edge.source)?.data.occupies, within)
  }
}

/** Nothing requires what cannot be had with it, and no configuration lists things that cannot be had together. */
function checkTogether(model: Model, node: Node): void {
  const nothing = { host: node.type === "configuration" ? node.owner : undefined, has: new Set<string>(), either: new Set<string>() }
  // Several values of one dimension in a configuration are alternatives, so none of them is certainly had.
  const members = node.type === "configuration" ? listed(node) : [node.id]
  const alternatives = (path: string): boolean => {
    const { dimension, owner } = model.nodes.get(path) ?? {}

    return dimension !== undefined && members.some((other) => other !== path && model.nodes.get(other)?.dimension === dimension && model.nodes.get(other)?.owner === owner)
  }
  const found = conflict(model, nothing, members.filter((path) => !alternatives(path)), { decide: decider(model) })
  if (found !== undefined) fail(model, node.id, `${node.id} cannot be had: ${described(model, found)}`)
}

/** The sets of things a condition can be met by: it needs all of one of them. What it needs to be absent is left out. */
function ways(model: Model, condition: unknown): string[][] {
  if (!isObject(condition)) return [[]]
  if (condition.kind === "and") return ways(model, condition.left).flatMap((left) => ways(model, condition.right).map((right) => [...left, ...right]))
  if (condition.kind === "or") return [...ways(model, condition.left), ...ways(model, condition.right)]
  if (condition.kind !== "compare" || !isObject(condition.left) || typeof condition.left.key !== "string") return [[]]
  const path = anchorOf(model, condition.left.key)

  return model.nodes.has(path) && !(isObject(condition.right) && condition.right.value === false) ? [[path]] : [[]]
}

/** Every record's "when", and every claim that places something, can hold in some way its host can be. */
function checkPossible(model: Model): void {
  const placing = new Map(model.edges.filter((edge) => edge.claim && places(model, edge)).map((edge) => [edge.source, edge]))
  for (const record of model.records.values()) {
    const edge = placing.get(record.id)
    const relation = model.relations.get(edge?.relation ?? "")
    const when = whenSchema.optional().parse(record.data.when)
    if (when === undefined && edge === undefined) continue
    const named = when === undefined ? [] : paths(when)
    const hosts = edge === undefined ? named.map((path) => ownerOf(model, anchorOf(model, path))).filter((path) => isHost(model, path)) : (edge.roles[relation?.object ?? ""] ?? [])
    const added = edge === undefined ? [] : (edge.roles[relation?.subject ?? ""] ?? [])
    const alternatives = when === undefined ? [[]] : ways(model, predicate(model, when))
    const nothing = { host: undefined, has: new Set<string>(), either: new Set<string>() }
    const ofHosts = hosts.length === 0 ? [nothing] : [...new Set(hosts)].flatMap((host) => worlds(model, host))
    const possible = ofHosts.some((world) =>
      alternatives.some((needed) => conflict(model, world, [...added, ...needed], { decide: decider(model) }) === undefined && (when === undefined || inWorld(model, when, world, [...added, ...needed]) !== "no")),
    )
    if (!possible) fail(model, record.id, `${record.id} can never apply: what it is limited to cannot be had together`)
  }
}

/** Throws on records that contradict what follows from positions, requirements and limits. */
export function checkExclusions(model: Model): void {
  for (const edge of model.edges) {
    if (model.relations.get(edge.relation)?.effect?.type === "only" && edge.when === undefined) fail(model, edge.source, `${edge.relation} needs a when`)
  }
  checkPositions(model)
  for (const node of model.nodes.values()) if (node.type === "item" || node.type === "configuration") checkTogether(model, node)
  checkPossible(model)
}
