import { onlyOfItsTime } from "./periods.ts"
import { listed } from "./exclusion.ts"
import { join } from "node:path"
import { z } from "zod"
import { checkStatements } from "./constraints.ts"
import { checkExclusions } from "./contradictions.ts"
import {
  claimFields,
  definitionTypes,
  fieldShape,
  issueFields,
  itemFields,
  type Kind,
  kindDefinition,
  matches,
  noteFields,
  organisationFields,
  recordTypes,
  type RecordType,
  reference,
  references,
  type Relation,
  relationDefinition,
  resourceFields,
  slug,
  sources,
  testedFields,
  text,
  type When,
  when,
  variations,
} from "./definitions.ts"
import { labelFields } from "./label.ts"
import { siteUrl } from "./social.ts"
import { isObject } from "./is-object.ts"
import { readTree, type Tree } from "./tree.ts"
import { anchorOf, checkRange, measureOf, paths } from "./when.ts"

/** A record, or a dimension value or configuration of an item: anything another record can name. */
export interface Node {
  id: string
  name: string
  type: RecordType | "dimension" | "configuration"
  /** The kind of an item. */
  kind?: string
  /** The item a dimension value or configuration belongs to. */
  owner?: string
  dimension?: string
  data: Record<string, unknown>
}

/** One statement of a relationship, from a claim or from a field. */
export interface Edge {
  relation: string
  roles: Record<string, string[]>
  /** The claim stating it, or the record or value whose field does. */
  source: string
  claim: boolean
  when?: When
}

export interface Model {
  /** Items, claims, issues, resources, organisations and notes. */
  records: Map<string, Node>
  /** The records, dimension values and configurations. */
  nodes: Map<string, Node>
  kinds: Map<string, Kind>
  relations: Map<string, Relation>
  edges: Edge[]
  /** The markdown file behind each record read from one. */
  documents: Map<string, string>
  /** The files that define a record or value, for error messages. */
  where: (id: string) => string
  /** The files that say what a record or value is, leaving out the records filed within it, with the one that names it first. */
  files: (id: string) => readonly string[]
}

type Raw = Map<string, Record<string, unknown>>

interface Vocabulary {
  kinds: ReadonlyMap<string, Kind>
  relations: ReadonlyMap<string, Relation>
}

const isRecord = (value: Readonly<Record<string, unknown>>): boolean => typeof value.type === "string" && [...recordTypes, ...definitionTypes].some((type) => type === value.type)

/** Splits the tree into the records in it. A record may sit anywhere, including inside another. */
function extract(tree: Tree): Raw {
  const found: Raw = new Map()
  const whereIs = (path: string): string => (tree.files.get(path) ?? []).join(", ")
  /** What is left of `value` once the records in it are taken out; undefined when nothing is. */
  const walk = (value: unknown, path: readonly string[], inside: boolean): unknown => {
    const id = path.join("/")
    if (!isObject(value)) {
      if (!inside) throw new Error(`${whereIs(id)}: ${id} is not part of a record`)

      return value
    }
    const own = path.length > 0 && isRecord(value)
    const entries = Object.entries(value).flatMap(([key, entry]): [string, unknown][] => {
      const rest = walk(entry, [...path, key], inside || own)

      return rest === undefined ? [] : [[key, rest]]
    })
    if (own) {
      if (!path.every((segment) => slug.safeParse(segment).success)) throw new Error(`${whereIs(id)}: ${id} is not a path of slugs`)
      found.set(id, Object.fromEntries(entries))

      return undefined
    }

    return entries.length === 0 && Object.keys(value).length > 0 ? undefined : Object.fromEntries(entries)
  }
  walk(tree.value, [], false)

  return found
}

function parse<T>(schema: z.ZodType<T>, value: unknown, where: string): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new Error(`${where}:\n${z.prettifyError(parsed.error)}`)

  return parsed.data
}

function checkRelation(id: string, relation: Relation, kinds: ReadonlyMap<string, Kind>, where: string): void {
  const fail = (message: string): never => {
    throw new Error(`${where}: ${message}`)
  }
  const role = (name: string): void => {
    if (!Object.hasOwn(relation.roles, name)) fail(`${id} has no role ${name}`)
  }
  role(relation.subject)
  role(relation.object)
  if (relation.scope !== undefined) role(relation.scope)
  if (relation.effect?.type === "places" && relation.effect.replaces !== undefined) role(relation.effect.replaces)
  for (const attribute of relation.effect?.type === "places" ? Object.keys(relation.effect.where ?? {}) : []) {
    if (relation.attributes?.[attribute] === undefined) fail(`${id} has no attribute ${attribute}`)
  }
  for (const name of relation.unique?.flat() ?? []) role(name)
  const targets = [...Object.values(relation.roles).flatMap(({ into, per }) => [...into, ...(per?.of ?? [])]), ...(relation.distinct ?? []).flatMap(({ of }) => of ?? [])]
  {
    for (const target of targets) {
      if ([...recordTypes, "dimension", "configuration"].includes(target)) continue
      const [, kind, dimension] = /^(kinds\/[^/]+)(?:\/dimensions\/([^/]+))?$/.exec(target) ?? []
      const found = kind === undefined ? undefined : kinds.get(kind)
      if (found === undefined || (dimension !== undefined && found.dimensions?.[dimension] === undefined)) fail(`${target} is not a record type, kind or dimension`)
    }
  }
}

/** The fields relations add to something, given what it is. */
function fieldsFor(relations: ReadonlyMap<string, Relation>, holder: Readonly<Pick<Node, "type" | "kind" | "dimension">>, owner?: Pick<Node, "kind">): Record<string, z.ZodType> {
  return Object.fromEntries(
    [...relations.values()].flatMap((relation): [string, z.ZodType][] => {
      const { field } = relation
      if (field === undefined || field === "when") return []
      const onConfiguration = field.startsWith("configurations.*.")
      if (onConfiguration !== (holder.type === "configuration")) return []
      if (!matches(holder, owner, relation.roles[relation.subject]?.into ?? [])) return []

      return [[field.replace("configurations.*.", ""), references.optional()]]
    }),
  )
}

/** What a dimension value or configuration says about itself, as a record does. */
const statedOn = { sources: sources.optional(), notes: text.optional() }

/** The schema of one value of one dimension of a kind. */
export function dimensionSchema(id: string, kind: Kind, dimension: string, relations: ReadonlyMap<string, Relation>): z.ZodObject {
  return z.strictObject({ name: text, ...statedOn, ...fieldShape(kind.dimensions?.[dimension]?.fields), ...fieldsFor(relations, { type: "dimension", dimension }, { kind: id }) })
}

/** The schema of one configuration of an item of a kind. */
export function configurationSchema(kind: Kind, relations: ReadonlyMap<string, Relation>): z.ZodObject {
  return z.strictObject({ name: text.optional(), ...statedOn, ...fieldShape(kind.configuration?.fields), ...fieldsFor(relations, { type: "configuration" }) })
}

/** The schema of an item of one kind, with the fields its kind and the relations declare. */
export function itemSchema(id: string, kind: Kind, relations: ReadonlyMap<string, Relation>): z.ZodObject {
  const dimensions = Object.fromEntries(Object.keys(kind.dimensions ?? {}).map((key) => [key, z.record(slug, dimensionSchema(id, kind, key, relations)).optional()]))
  const configuration = configurationSchema(kind, relations)

  return z.strictObject({
    ...itemFields,
    ...fieldShape(kind.fields),
    ...dimensions,
    configurations: z.record(slug, configuration).optional(),
    ...fieldsFor(relations, { type: "item", kind: id }),
  })
}

/** The schema of a claim of one relation, with its attributes and evidence. */
export function claimSchema(relation: Relation): z.ZodObject {
  const evidence = relation.evidence === undefined ? {} : { evidence: z.enum(relation.evidence.allowed).optional(), ...testedFields }

  const occupies = relation.effect?.type === "places" ? { occupies: z.array(slug).min(1).optional() } : {}

  return z.strictObject({ ...claimFields, ...evidence, ...occupies, ...fieldShape(relation.attributes) })
}

export function recordSchema(type: Exclude<RecordType, "item" | "claim">, relations: ReadonlyMap<string, Relation>): z.ZodObject {
  const base = { issue: issueFields, resource: resourceFields, organisation: organisationFields, note: noteFields }[type]

  return z.strictObject({ ...base, ...fieldsFor(relations, { type }) })
}

const typed = z.object({ type: z.enum(recordTypes), name: text.optional(), kind: reference.optional(), relation: reference.optional() })
const entries = z.record(z.string(), z.record(z.string(), z.unknown()))

/** A configuration with each phase that its dates leave it only one of, where it names none. */
function dated(configuration: Node, values: readonly Node[]): Node {
  const of = listed(configuration)
  const made = values.filter(({ id }) => of.includes(id))
  const found = [...Map.groupBy(values, (value) => value.dimension).values()].flatMap((same) => (same.some(({ id }) => of.includes(id)) ? [] : (onlyOfItsTime(same, made)?.id ?? [])))

  return found.length === 0 ? configuration : { ...configuration, data: { ...configuration.data, of: [...of, ...found] } }
}

/** The record and, for an item, its dimension values and configurations. */
function readRecord({ id, raw, where }: Readonly<{ id: string; raw: Record<string, unknown>; where: string }>, { kinds, relations }: Vocabulary): Node[] {
  const { type, kind, relation, name } = parse(typed, raw, where)
  if (type === "claim") {
    const definition = relations.get(relation ?? "")
    if (definition === undefined) throw new Error(`${where}: unknown relation ${relation ?? ""}`)
    const data = parse(claimSchema(definition), raw, where)

    return [{ id, name: name ?? "", type, data }]
  }
  if (type !== "item") return [{ id, name: name ?? "", type, data: parse(recordSchema(type, relations), raw, where) }]
  const definition = kinds.get(kind ?? "")
  if (definition === undefined || kind === undefined) throw new Error(`${where}: unknown kind ${kind ?? ""}`)
  const data = parse(itemSchema(kind, definition, relations), raw, where)
  const item: Node = { id, name: name ?? "", type, kind, data }
  const values = Object.keys(definition.dimensions ?? {}).flatMap((dimension) =>
    Object.entries(parse(entries, data[dimension] ?? {}, where)).map(([key, value]): Node => ({ id: `${id}/${dimension}/${key}`, name: String(value.name), type: "dimension", owner: id, dimension, data: value })),
  )
  const configurations = Object.entries(parse(entries, data.configurations ?? {}, where)).map(
    ([key, value]): Node => ({ id: `${id}/configurations/${key}`, name: typeof value.name === "string" ? value.name : key, type: "configuration", owner: id, data: value }),
  )

  return [item, ...values, ...configurations.map((configuration) => dated(configuration, values))]
}

/** A measure's path stands for its item. */
function anchor(nodes: ReadonlyMap<string, Node>, kinds: ReadonlyMap<string, Kind>, path: string): string {
  return nodes.has(path) ? path : anchorOf({ nodes, kinds }, path)
}

/** Each statement a claim or a field makes. */
function statements(nodes: ReadonlyMap<string, Node>, { kinds, relations }: Vocabulary): Edge[] {
  const list = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).filter((entry) => typeof entry === "string")
  const claims = z.object({ relation: reference, roles: z.record(z.string(), references), when: when.optional() })

  return [...nodes.values()].flatMap((node): Edge[] => {
    if (node.type === "claim") {
      const claim = claims.parse(node.data)
      const roles = Object.fromEntries(Object.entries(claim.roles).map(([role, value]) => [role, list(value)]))

      return [{ relation: claim.relation, roles, source: node.id, claim: true, when: claim.when }]
    }

    return [...relations].flatMap(([id, { field, subject, object, roles }]): Edge[] => {
      if (field === undefined) return []
      if (field.startsWith("configurations.*.") !== (node.type === "configuration")) return []
      if (field === "when") {
        // A claim's "when" is part of the claim; for an issue or resource it is the relationship itself.
        if (!matches(node, undefined, roles[subject]?.into ?? []) || node.data.when === undefined) return []

        return [...new Set(paths(when.parse(node.data.when)).map((path) => anchor(nodes, kinds, path)))].map((path) => ({ relation: id, roles: { [subject]: [node.id], [object]: [path] }, source: node.id, claim: false }))
      }
      const owner = node.owner === undefined ? undefined : nodes.get(node.owner)
      if (!matches(node, owner, roles[subject]?.into ?? [])) return []

      return list(node.data[field.replace("configurations.*.", "")]).map((value) => ({ relation: id, roles: { [subject]: [node.id], [object]: [value] }, source: node.id, claim: false }))
    })
  })
}

/** The strings in a value outside the named fields. */
function strings(value: unknown, skip: ReadonlySet<string>): string[] {
  if (typeof value === "string") return [value]
  if (Array.isArray(value)) return value.flatMap((entry: unknown) => strings(entry, skip))
  if (!isObject(value)) return []

  return Object.entries(value).flatMap(([key, entry]) => (skip.has(key) ? [] : strings(entry, skip)))
}

/** Throws on a reference to nothing, a list that names a thing beside its own dimension value, and a path held where no relation says what it means. */
function checkReferences(model: Model): void {
  const { nodes, relations, where } = model
  const known = (path: string, source: string): void => {
    if (!nodes.has(path)) throw new Error(`${where(source)}: unknown reference ${path}`)
  }
  for (const edge of model.edges) for (const path of Object.values(edge.roles).flat()) known(path, edge.source)
  const declared = new Set(["type", "kind", "relation", "roles", "when", "tested", "variations"])
  for (const { field } of relations.values()) if (field !== undefined) declared.add(field.replace("configurations.*.", ""))
  const conditions = z.object({ when: when.optional(), tested: z.object({ of: z.array(reference) }).optional() })
  for (const record of model.records.values()) {
    const { when: condition, tested } = conditions.parse(record.data)
    for (const path of tested?.of ?? []) known(path, record.id)
    if (condition !== undefined) {
      const named = paths(condition)
      for (const path of named) if (measureOf(model, path) === undefined) known(path, record.id)
      for (const entry of Array.isArray(condition) ? condition : []) {
        if (typeof entry === "string") continue
        try {
          checkRange(model, entry)
        } catch (error) {
          throw new Error(`${where(record.id)}: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
        }
      }
      if (Array.isArray(condition)) {
        const implied = named.find((path) => named.includes(nodes.get(path)?.owner ?? ""))
        if (implied !== undefined) throw new Error(`${where(record.id)}: ${implied} already implies ${nodes.get(implied)?.owner ?? ""}`)
      }
    }
    const stray = strings(record.data, declared).find((value) => nodes.has(value))
    if (stray !== undefined) throw new Error(`${where(record.id)}: holds ${stray}, but no relation declares the field it is in`)
  }
}

/** A variation changes only fields of its item's kind, where things that exist are had. */
function checkVariations({ records, nodes, kinds, where }: Model): void {
  for (const record of records.values()) {
    for (const { when: needed, fields } of variations.optional().parse(record.data.variations) ?? []) {
      const missing = needed.find((path) => !nodes.has(path))
      if (missing !== undefined) throw new Error(`${where(record.id)}: unknown reference ${missing}`)
      const unknown = Object.keys(fields).find((field) => kinds.get(record.kind ?? "")?.fields?.[field] === undefined)
      if (unknown !== undefined) throw new Error(`${where(record.id)}: ${unknown} is not a field of its kind`)
    }
  }
}

/** The schema names a file defining `path` may give: of the record there, of the part of an item there, or of a map of the records below it. */
function schemaNames(path: string, raw: Raw): string[] {
  const own = raw.get(path)
  if (own !== undefined) {
    if (own.type === "item") return [String(own.kind)]

    return own.type === "claim" ? [String(own.relation), "claim"] : [String(own.type)]
  }
  const segments = path.split("/")
  for (let length = segments.length - 1; length > 0; length -= 1) {
    const holder = raw.get(segments.slice(0, length).join("/"))
    if (holder === undefined) continue
    const [part = "", value] = segments.slice(length)
    if (holder.type !== "item" || segments.length - length > 2) return []

    return [`${String(holder.kind)}/${part}${value === undefined ? "" : "/value"}`]
  }

  return ["records"]
}

/** A "$schema" line names the published schema of what the file holds, so that an editor checks against the right one. */
function checkSchemaLines(tree: Tree, raw: Raw): void {
  for (const { file, path, schema } of tree.schemaLines) {
    if (!schemaNames(path, raw).some((name) => schema === `${siteUrl}/schema/${name}.schema.json`)) throw new Error(`${file}: "$schema" names no schema of what the file holds`)
  }
}

/** Works out, once for each path asked about, which files say what is there. */
function ownFiles(tree: Tree): Model["files"] {
  const found = new Map<string, readonly string[]>()
  const gather = (value: unknown, path: string, into: Set<string>): void => {
    const held = isObject(value) ? Object.entries(value) : []
    if (held.length === 0) for (const file of tree.files.get(path) ?? []) into.add(file)
    for (const [key, entry] of held) if (!(isObject(entry) && isRecord(entry))) gather(entry, `${path}/${key}`, into)
  }

  return (id) => {
    let files = found.get(id)
    if (files === undefined) {
      const value = id.split("/").reduce<unknown>((at, segment) => (isObject(at) ? at[segment] : undefined), tree.value)
      const into = new Set<string>()
      gather(value, id, into)
      const naming = tree.files.get(`${id}/name`)?.[0]
      files = [...into].sort((first, second) => Number(second === naming) - Number(first === naming) || first.localeCompare(second, "en-GB"))
      found.set(id, files)
    }

    return files
  }
}

/**
 * Reads, validates and links every record under `<root>/data`.
 * Throws, naming the files, on anything a kind or relation does not allow.
 */
export function loadModel(root: string): Model {
  const tree = readTree(join(root, "data"))
  const raw = extract(tree)
  const where = (id: string): string => {
    for (let path = id; path !== ""; path = path.slice(0, Math.max(path.lastIndexOf("/"), 0))) {
      const files = tree.files.get(path)
      if (files !== undefined) return files.join(", ")
    }

    return id
  }
  const kinds = new Map<string, Kind>()
  const relations = new Map<string, Relation>()
  for (const [id, record] of raw) {
    if (record.type === "kind") kinds.set(id, parse(kindDefinition, record, where(id)))
    if (record.type === "relation") relations.set(id, parse(relationDefinition, record, where(id)))
  }
  for (const [id, relation] of relations) checkRelation(id, relation, kinds, where(id))
  for (const [id, { label, fields }] of kinds) {
    const unknown = label === undefined ? undefined : labelFields(label).find((field) => fields?.[field] === undefined)
    if (unknown !== undefined) throw new Error(`${where(id)}: the label names ${unknown}, which the kind has no field for`)
  }
  for (const [id, { expects }] of kinds) {
    const unknown = expects?.find((relation) => !relations.has(relation))
    if (unknown !== undefined) throw new Error(`${where(id)}: unknown relation ${unknown}`)
  }

  const nodes = new Map<string, Node>()
  const records = new Map<string, Node>()
  for (const [id, record] of raw) {
    if (definitionTypes.some((type) => type === record.type)) continue
    const [own, ...values] = readRecord({ id, raw: record, where: where(id) }, { kinds, relations })
    if (own === undefined) continue
    records.set(id, own)
    for (const node of [own, ...values]) {
      if (nodes.has(node.id)) throw new Error(`${where(node.id)}: ${node.id} is both a record and a value of another`)
      nodes.set(node.id, node)
    }
  }
  checkSchemaLines(tree, raw)

  const documents = new Map(tree.documents)
  const model: Model = { records, nodes, kinds, relations, edges: statements(nodes, { kinds, relations }), documents, where, files: ownFiles(tree) }
  checkReferences(model)
  checkVariations(model)
  checkStatements(model)
  checkExclusions(model)

  return model
}
