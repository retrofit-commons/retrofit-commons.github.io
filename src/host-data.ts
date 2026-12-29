import { z } from "zod"
import { kindDefinition, relationDefinition, variations, when as whenSchema } from "./definitions.ts"
import { listed } from "./exclusion.ts"
import type { Edge, Model, Node } from "./model.ts"
import { anchorOf, isHost, paths } from "./when.ts"

/* What the browser needs of one host to work out its pages' tables itself: the same model, with only what concerns the host. */

const node = z.strictObject({
  id: z.string(),
  name: z.string(),
  type: z.enum(["item", "claim", "issue", "resource", "organisation", "note", "dimension", "configuration"]),
  kind: z.string().optional(),
  owner: z.string().optional(),
  dimension: z.string().optional(),
  data: z.record(z.string(), z.unknown()),
  /** Which of the sent files say what it is, by place, so that each path is sent once. */
  from: z.array(z.number()),
})

const edge = z.strictObject({ relation: z.string(), roles: z.record(z.string(), z.array(z.string())), source: z.string(), claim: z.boolean(), when: whenSchema.optional() })

const shape = z.strictObject({
  files: z.array(z.string()),
  records: z.array(z.string()),
  nodes: z.array(node),
  kinds: z.array(z.tuple([z.string(), kindDefinition])),
  relations: z.array(z.tuple([z.string(), relationDefinition])),
  edges: z.array(edge),
})

export type HostData = z.input<typeof shape>

/** Every item that things are fitted to. */
export function hostsOf(model: Model): string[] {
  return [...model.records.values()].flatMap((record) => (record.type === "item" && isHost(model, record.id) ? [record.id] : []))
}

const statements = new Set<Node["type"]>(["claim", "issue", "resource", "note"])

/** The paths a record names: in its own condition and in what its statements say. */
function namedBy(model: Model, record: Node, edges: readonly Edge[]): string[] {
  const condition = whenSchema.optional().parse(record.data.when)
  const limits = condition === undefined ? [] : paths(condition).map((path) => anchorOf(model, path))

  return [...limits, ...edges.flatMap((each) => Object.values(each.roles).flat())]
}

/** An item's data without its dimensions' values, each of which is a node of its own: a car's variants are most of its bytes, and every host that shares a statement with it is sent it. */
function withoutValues(record: Node, dimensions: ReadonlySet<string> | undefined): Node["data"] {
  return dimensions === undefined ? record.data : Object.fromEntries(Object.entries(record.data).filter(([key]) => !dimensions.has(key)))
}

/** The part of the model that the pages of `host` read. */
export function hostData(model: Model, host: string): HostData {
  const bySource = Map.groupBy(model.edges, (each) => each.source)
  const byName = new Map<string, Edge[]>()
  for (const each of model.edges) {
    for (const id of new Set(Object.values(each.roles).flat())) {
      const list = byName.get(id)
      if (list === undefined) byName.set(id, [each])
      else list.push(each)
    }
  }
  const nodes = new Set<string>()
  const edges = new Set<Edge>()
  const waiting: string[] = []
  const add = (id: string): void => {
    if (nodes.has(id) || !model.nodes.has(id)) return
    nodes.add(id)
    waiting.push(id)
  }
  const covered = [host, ...[...model.nodes.values()].flatMap((each) => (each.owner === host ? [each.id, ...(each.type === "configuration" ? listed(each) : [])] : []))]
  for (const id of covered) add(id)
  // Everything a statement records on the host is offered as a choice, whether or not anything else is said of it.
  for (const each of byName.get(host) ?? []) {
    edges.add(each)
    add(each.source)
    for (const path of Object.values(each.roles).flat()) add(path)
  }
  const about = new Set(covered)
  for (const record of model.records.values()) {
    if (statements.has(record.type) && namedBy(model, record, bySource.get(record.id) ?? []).some((path) => about.has(path))) add(record.id)
  }
  // What a thing needs, rules out, is limited to or is made by decides how it reads, and where it goes on this host.
  const bears = (each: Edge): boolean => {
    const relation = model.relations.get(each.relation)
    if (relation === undefined) return false
    if (relation.groups === true) return true
    const type = relation.effect?.type
    if (type === "places") return each.roles[relation.object]?.includes(host) === true

    return type !== undefined
  }
  // A list grows while it is walked, so each thing added is visited in turn.
  for (const id of waiting) {
    const each = model.nodes.get(id)
    if (each === undefined) continue
    if (each.owner !== undefined) add(each.owner)
    for (const { when: needed } of variations.optional().parse(each.data.variations) ?? []) for (const path of needed) add(path)
    const condition = whenSchema.optional().parse(each.data.when)
    for (const path of condition === undefined ? [] : paths(condition)) add(anchorOf(model, path))
    const stated = [...(bySource.get(id) ?? []), ...(each.type === "item" && !isHost(model, id) ? (byName.get(id) ?? []).filter((one) => bears(one)) : [])]
    for (const one of stated) {
      edges.add(one)
      add(one.source)
      for (const path of Object.values(one.roles).flat()) add(path)
      for (const path of one.when === undefined ? [] : paths(one.when)) add(anchorOf(model, path))
    }
  }

  // In the model's own order, which the order of rows follows.
  const sent = [...model.nodes.values()].filter((each) => nodes.has(each.id))
  const files = [...new Set(sent.flatMap((each) => model.files(each.id)))]
  const dimensions = new Map<string, Set<string>>()
  for (const { owner, dimension } of model.nodes.values()) {
    if (owner === undefined || dimension === undefined) continue
    dimensions.set(owner, (dimensions.get(owner) ?? new Set<string>()).add(dimension))
  }
  const place = new Map(files.map((file, index) => [file, index]))

  return {
    files,
    records: [...model.records.keys()].filter((id) => nodes.has(id)),
    nodes: sent.map((each) => ({ ...each, data: withoutValues(each, dimensions.get(each.id)), from: model.files(each.id).map((file) => place.get(file) ?? -1) })),
    kinds: [...model.kinds],
    relations: [...model.relations],
    edges: model.edges.filter((each) => edges.has(each)),
  }
}

/** A model of what a host's file holds. */
export function revive(sent: unknown): Model {
  const data = shape.parse(sent)
  const nodes = new Map<string, Node>(data.nodes.map((each) => [each.id, each]))
  const files = new Map(data.nodes.map((each) => [each.id, each.from.flatMap((index) => data.files[index] ?? [])]))

  return {
    records: new Map(data.records.flatMap((id): [string, Node][] => {
      const found = nodes.get(id)

      return found === undefined ? [] : [[id, found]]
    })),
    nodes,
    kinds: new Map(data.kinds),
    relations: new Map(data.relations),
    edges: data.edges,
    documents: new Map(),
    where: (id) => id,
    files: (id) => files.get(id) ?? [],
  }
}
