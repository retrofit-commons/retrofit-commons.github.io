import { createSyncEvaluator, type SyncResolvers } from "trilean"
import { z } from "zod"
import { matches, nameKey, type Relation, when } from "./definitions.ts"
import type { Edge, Model, Node } from "./model.ts"
import { isObject } from "./is-object.ts"
import { ownerOf, paths, requiredPaths } from "./when.ts"

const fail = (model: Model, source: string, message: string): never => {
  throw new Error(`${model.where(source)}: ${message}`)
}

const relationOf = (model: Model, edge: Edge): Relation => {
  const relation = model.relations.get(edge.relation)
  if (relation === undefined) throw new Error(`${model.where(edge.source)}: unknown relation ${edge.relation}`)

  return relation
}

/** The same value with every list sorted, so that the order entries were written in makes no difference. */
function unordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((entry: unknown) => JSON.stringify(unordered(entry))).sort()
  if (!isObject(value)) return value

  return Object.fromEntries(
    Object.entries(value)
      .sort(([first], [second]) => first.localeCompare(second, "en-GB"))
      .map(([key, entry]) => [key, unordered(entry)]),
  )
}

const same = (value: unknown): string => JSON.stringify(unordered(value))

/** Every role is one the relation has, holds an allowed number of values, and each of an allowed kind. */
function checkRoles(model: Model, edge: Edge): void {
  const { roles } = relationOf(model, edge)
  const stray = Object.keys(edge.roles).find((role) => !Object.hasOwn(roles, role))
  if (stray !== undefined) fail(model, edge.source, `${edge.relation} has no role ${stray}`)
  for (const [role, { into, count = { min: 1, max: 1 } }] of Object.entries(roles)) {
    const values = edge.roles[role] ?? []
    // A field holds one statement for each of its values, so only a claim is counted.
    if (edge.claim && (values.length < (count.min ?? 0) || values.length > (count.max ?? Infinity))) fail(model, edge.source, `${role} needs ${String(count.min ?? 0)} to ${String(count.max ?? "any number of")} values`)
    for (const value of values) {
      const node = model.nodes.get(value)
      if (node === undefined || !matches(node, model.nodes.get(node.owner ?? ""), into)) fail(model, edge.source, `${role} must be ${into.join(" or ")}, not ${value}`)
    }
  }
}

const claimData = z.object({ evidence: z.string().optional(), sources: z.array(z.unknown()).optional(), tested: z.unknown().optional() })

/** A claim gives the evidence its relation asks for, with what that evidence needs. */
function checkEvidence(model: Model, edge: Edge): void {
  const { evidence } = relationOf(model, edge)
  if (evidence === undefined || !edge.claim) return
  const data = claimData.parse(model.nodes.get(edge.source)?.data)
  if (data.evidence === undefined) {
    if (evidence.required === true) fail(model, edge.source, `${edge.relation} needs evidence`)

    return
  }
  if (evidence.sourced?.includes(data.evidence) === true && (data.sources ?? []).length === 0) fail(model, edge.source, `${data.evidence} evidence needs a source`)
  const needsUnit = evidence.tested?.includes(data.evidence) === true
  if (needsUnit !== (data.tested !== undefined)) fail(model, edge.source, `${data.evidence} evidence ${needsUnit ? "records what it was tried on" : "does not record a unit tried"}`)
}

/** What a statement says, whoever says it: its relation, participants, limit and attributes. */
function identity(model: Model, edge: Edge): string {
  const { symmetric, subject, object } = relationOf(model, edge)
  const roles = symmetric === true ? { both: [...(edge.roles[subject] ?? []), ...(edge.roles[object] ?? [])] } : edge.roles
  const data = edge.claim ? { ...model.nodes.get(edge.source)?.data, roles: undefined, name: undefined } : undefined

  return same({ relation: edge.relation, roles, data })
}

function rejectRepeats(model: Model): void {
  const seen = new Map<string, string>()
  for (const edge of model.edges) {
    const key = identity(model, edge)
    const first = seen.get(key)
    if (first !== undefined) fail(model, edge.source, `repeats what ${model.where(first)} states`)
    seen.set(key, edge.source)
  }
}

/** The attributes of a claim: everything but what names and limits it. */
function attributes(model: Model, edge: Edge): string {
  return same({ ...model.nodes.get(edge.source)?.data, roles: undefined, name: undefined, when: undefined })
}

/** A statement already made about something more general need not be made again of its parts. */
function rejectInherited(model: Model): void {
  const covers = (general: string, specific: string): boolean => general === specific || model.nodes.get(specific)?.owner === general
  const limit = (edge: Edge): string => same(edge.when ?? null)
  const claims = model.edges.filter((edge) => edge.claim && relationOf(model, edge).inherited === true)
  for (const narrow of claims) {
    const broad = claims.find(
      (wide) =>
        wide !== narrow &&
        wide.relation === narrow.relation &&
        (wide.when === undefined || limit(wide) === limit(narrow)) &&
        attributes(model, wide) === attributes(model, narrow) &&
        Object.entries(narrow.roles).every(([role, values]) => values.every((value) => wide.roles[role]?.some((other) => covers(other, value)) === true)),
    )
    if (broad !== undefined) fail(model, narrow.source, `already inherited from ${model.where(broad.source)}`)
  }
}

function rejectCyclesAndShortcuts(model: Model): void {
  for (const [id, { acyclic, transitive, subject, object }] of model.relations) {
    if (acyclic !== true && transitive !== true) continue
    const edges = model.edges.filter((edge) => edge.relation === id)
    const next = new Map<string, { to: string; source: string }[]>()
    for (const edge of edges) {
      for (const from of edge.roles[subject] ?? []) next.set(from, [...(next.get(from) ?? []), ...(edge.roles[object] ?? []).map((to) => ({ to, source: edge.source }))])
    }
    for (const [start, direct] of next) {
      // Everything reachable through at least one other participant.
      const reached = new Set<string>()
      const pending = direct.flatMap(({ to }) => next.get(to) ?? []).map(({ to }) => to)
      for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
        if (reached.has(at)) continue
        reached.add(at)
        pending.push(...(next.get(at) ?? []).map(({ to }) => to))
      }
      const [first] = direct
      if (acyclic === true && (reached.has(start) || direct.some(({ to }) => to === start))) fail(model, first?.source ?? start, `${id} goes in a cycle through ${start}`)
      const shortcut = transitive === true ? direct.find(({ to }) => reached.has(to)) : undefined
      if (shortcut !== undefined) fail(model, shortcut.source, `${start} to ${shortcut.to} already follows from other statements of ${id}`)
    }
  }
}

/** Cardinality per participant, and roles that no two statements may share. */
function checkCounts(model: Model): void {
  for (const [id, relation] of model.relations) {
    const edges = model.edges.filter((edge) => edge.relation === id)
    for (const [role, { into, per }] of Object.entries(relation.roles)) {
      if (per === undefined) continue
      const counts = new Map<string, number>()
      for (const value of edges.flatMap((edge) => edge.roles[role] ?? [])) counts.set(value, (counts.get(value) ?? 0) + 1)
      for (const [value, count] of counts) {
        if (per.max !== undefined && count > per.max) fail(model, value, `${id} allows at most ${String(per.max)} statements with ${value} as ${role}`)
      }
      if (per.min === undefined) continue
      for (const node of model.nodes.values()) {
        if (matches(node, model.nodes.get(node.owner ?? ""), per.of ?? into) && (counts.get(node.id) ?? 0) < per.min) fail(model, node.id, `${node.id}: ${id} needs at least ${String(per.min)} statements with it as ${role}`)
      }
    }
    for (const unique of relation.unique ?? []) {
      const seen = new Set<string>()
      for (const edge of edges) {
        const key = same(unique.map((role) => edge.roles[role] ?? []))
        if (seen.has(key)) fail(model, edge.source, `another statement of ${id} has the same ${unique.join(" and ")}`)
        seen.add(key)
      }
    }
  }
}

/** The values of a field in the form compared, with a name read with and without its owner's name in front. */
function compared(node: Node, field: string, owner: string): string[] {
  const value: unknown = node.data[field]
  const values = (Array.isArray(value) ? value : [value]).filter((entry) => typeof entry === "string").map((entry: string) => nameKey(entry))
  const prefix = nameKey(owner)

  return [...new Set(values.map((entry) => (entry.startsWith(prefix) ? entry.slice(prefix.length) : entry)))]
}

type Distinct = NonNullable<Relation["distinct"]>[number]

/** Whether the rule's relationships set two subjects apart: both make statements of one, about wholly different things. */
function toldApart(model: Model, rule: Distinct, first: string, second: string): boolean {
  return (rule.apart ?? []).some((id) => {
    const { subject, object } = model.relations.get(id) ?? { subject: "", object: "" }
    const about = (value: string): string[] =>
      model.edges.filter((edge) => edge.relation === id && edge.roles[subject]?.includes(value) === true).flatMap((edge) => (edge.roles[object] ?? []).map((path) => ownerOf(model, path)))
    const [mine, theirs] = [about(first), about(second)]

    return mine.length > 0 && theirs.length > 0 && !mine.some((path) => theirs.includes(path))
  })
}

/** Throws when two subjects of one object share a value of the rule's fields. */
function checkRule(model: Model, id: string, rule: Distinct): void {
  const { subject, object } = model.relations.get(id) ?? { subject: "", object: "" }
  const pairs = model.edges.filter((edge) => edge.relation === id).flatMap((edge) => (edge.roles[subject] ?? []).map((value) => ({ value, owner: edge.roles[object]?.[0] ?? "" })))
  const seen = new Map<string, string[]>()
  for (const { value, owner } of pairs) {
    const node = model.nodes.get(value)
    if (node === undefined || (rule.of !== undefined && !matches(node, model.nodes.get(node.owner ?? ""), rule.of))) continue
    const kind = rule.per === "kind" ? (node.kind ?? node.type) : ""
    for (const entry of new Set(rule.fields.flatMap((field) => compared(node, field, model.nodes.get(owner)?.name ?? "")))) {
      const key = same([owner, kind, entry])
      const earlier = seen.get(key) ?? []
      const first = earlier.find((other) => !toldApart(model, rule, value, other))
      if (first !== undefined) fail(model, value, `same ${rule.fields.join(" or ")} as ${model.where(first)}`)
      seen.set(key, [...earlier, value])
    }
  }
}

/** Subjects of one object, such as the things of one maker, stay distinct in the fields the relation names. */
function checkDistinct(model: Model): void {
  for (const [id, { distinct }] of model.relations) for (const rule of distinct ?? []) checkRule(model, id, rule)
}

const collection = z.strictObject({ relation: z.string(), where: z.record(z.string(), z.string()) })

/**
 * The relation's own rule, over the other relationships. A reference names a role of the statement, or inside a collection a role of its members.
 * A collection is the statements of a relation whose roles match the named roles of this one.
 */
function checkRules(model: Model): void {
  for (const edge of model.edges) {
    const { requires } = relationOf(model, edge)
    if (requires === undefined) continue
    const read = (roles: Edge["roles"], role: string): string | undefined => roles[role]?.join(" ")
    const resolvers: SyncResolvers = {
      resolveValue: (key, context) => {
        const roles = z.object({ roles: z.record(z.string(), z.array(z.string())).optional() }).parse(context).roles ?? edge.roles
        const value = typeof key === "string" ? read(roles, key) : undefined

        return value === undefined ? { found: false } : { found: true, value: { kind: "text", value } }
      },
      resolveLookup: () => ({ found: false }),
      resolveCollection: (wanted) => {
        const { relation, where } = collection.parse(wanted)

        return model.edges
          .filter((other) => other.relation === relation && Object.entries(where).every(([theirs, ours]) => read(other.roles, theirs) === read(edge.roles, ours)))
          .map(({ roles }) => ({ roles }))
      },
    }
    const found = createSyncEvaluator({}).evaluatePredicate(requires, {}, resolvers)
    if (found.status !== "definite" || !found.value) fail(model, edge.source, `the rule of ${edge.relation} is not met`)
  }
}

const named = z.object({ name: z.string(), of: z.unknown().optional() })

/** No two dimension values or configurations of a thing say the same, no two resources a title and address, and no two organisations a name or address. */
function checkIdentities(model: Model): void {
  const seen = new Map<string, string>()
  const claim = (id: string, label: string, value: unknown): void => {
    const key = same([label, value])
    const first = seen.get(key)
    if (first !== undefined) fail(model, id, `${id} has the same ${label} as ${first}`)
    seen.set(key, id)
  }
  for (const node of model.nodes.values()) {
    const data = named.safeParse(node.data)
    // One name may cover two configurations, so those are compared by what they list.
    if (node.type === "dimension") claim(node.id, "name", [node.owner, node.dimension, { ...node.data, name: nameKey(node.name), sources: undefined, notes: undefined }])
    if (node.type === "configuration") claim(node.id, "configuration", [node.owner, { ...node.data, name: undefined, sources: undefined, notes: undefined }])
    if (node.type === "resource" && typeof node.data.url === "string") claim(node.id, "title and address", [nameKey(node.name), node.data.url])
    if (node.type === "organisation" && data.success) {
      claim(node.id, "organisation name", nameKey(data.data.name))
      if (typeof node.data.url === "string") claim(node.id, "organisation url", node.data.url)
    }
  }
}

/** An item of a kind that needs sources has one, or is named in a claim that records a unit it was tried on. */
function checkSourced(model: Model): void {
  const tried = new Set(model.edges.filter((edge) => edge.claim && model.nodes.get(edge.source)?.data.tested !== undefined).flatMap((edge) => Object.values(edge.roles).flat()))
  for (const node of model.records.values()) {
    if (model.kinds.get(node.kind ?? "")?.sourced !== true || tried.has(node.id)) continue
    const data = z.object({ sources: z.array(z.unknown()).optional() }).parse(node.data)
    if ((data.sources ?? []).length === 0) fail(model, node.id, `${node.id} needs a source`)
  }
}

/** Every host that a "when" requires a subject of a conditional relation on is one of that subject's objects. */
function checkConditional(model: Model): void {
  for (const [id, { conditional, subject, object, roles }] of model.relations) {
    if (conditional !== true) continue
    const recorded = new Map<string, string[]>()
    for (const edge of model.edges.filter((each) => each.relation === id)) {
      for (const value of edge.roles[subject] ?? []) recorded.set(value, [...(recorded.get(value) ?? []), ...(edge.roles[object] ?? [])])
    }
    for (const record of model.records.values()) checkRecorded(model, record, { recorded, hosts: roles[object]?.into ?? [] })
  }
}

/** The hosts a record is about are those its "when" names, and for a claim the value of its relation's scope. */
function checkRecorded(model: Model, record: Node, { recorded, hosts }: Readonly<{ recorded: ReadonlyMap<string, string[]>; hosts: readonly string[] }>): void {
  const condition = when.optional().parse(record.data.when)
  if (condition === undefined) return
  const scoped = model.edges.filter((edge) => edge.claim && edge.source === record.id).flatMap((edge) => edge.roles[model.relations.get(edge.relation)?.scope ?? ""] ?? [])
  const isHostOfKind = (path: string): boolean => {
    const node = model.nodes.get(path)

    return node !== undefined && matches(node, undefined, hosts)
  }
  const about = new Set([...paths(condition), ...scoped].map((path) => ownerOf(model, path)).filter((path) => isHostOfKind(path)))
  for (const needed of requiredPaths(condition)) {
    const on = recorded.get(needed)
    const missing = on === undefined ? undefined : [...about].find((host) => !on.includes(host))
    if (missing !== undefined) fail(model, record.id, `${needed} is not recorded on ${missing}`)
  }
}

/** Every rule that holds between records. */
export function checkStatements(model: Model): void {
  for (const edge of model.edges) {
    checkRoles(model, edge)
    checkEvidence(model, edge)
  }
  rejectRepeats(model)
  rejectInherited(model)
  rejectCyclesAndShortcuts(model)
  checkCounts(model)
  checkDistinct(model)
  checkRules(model)
  checkIdentities(model)
  checkSourced(model)
  checkConditional(model)
}
