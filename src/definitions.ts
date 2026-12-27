import { PredicateNodeSchema } from "trilean/zod"
import { z } from "zod"
import type { Node } from "./model.ts"

export const text = z.string().trim().min(1)
export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
/** A record, dimension value or configuration, named by its path under `data/`, which is also its address. */
export const reference = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)+$/)

/** Reduces a name to the form compared for duplicates: case, spacing, hyphens and compatibility characters make no difference. */
export function nameKey(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/[\s\p{Pd}]+/gu, "")
}

/** A list in which no two entries have the same key. The published JSON Schema can only say that no two are identical. */
function distinct<T extends z.ZodType>(list: z.ZodArray<T>, key: (entry: z.output<T>) => string = (entry) => JSON.stringify(entry)): z.ZodArray<T> {
  return list.refine((entries) => new Set(entries.map((entry) => key(entry))).size === entries.length, { error: "repeats an entry" }).meta({ uniqueItems: true })
}

/** Only web addresses: the site renders a source as a link, so a "javascript:" URL would run in the reader's browser. */
export const webUrl = z.url({ protocol: /^https?$/ })
/** Where something was read: a bare address, or the address with what is known about that reading of it. */
export const source = z.union([webUrl, z.strictObject({ url: webUrl, title: text.optional(), retrieved: z.iso.date().optional(), archive: webUrl.optional() })])
export type SourceEntry = z.infer<typeof source>
export type Source = Exclude<SourceEntry, string>
const sourceUrl = (entry: SourceEntry): string => (typeof entry === "string" ? entry : entry.url)
export const sources = distinct(z.array(source), sourceUrl)
const names = distinct(z.array(text), nameKey)
export const references = z.union([reference, distinct(z.array(reference).min(1))])

/** A date known to the year, month or day. */
export const period = z.string().regex(/^(19|20)\d{2}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/)

/** A serial or similar identifier, or the part of one a maker publishes. Too short to hold a whole vehicle identification number. */
export const identifier = z.string().regex(/^[A-Z0-9]{1,10}$/)

const bound = z.union([period, identifier, z.number()])

/** A window of one of a kind's measures, inclusive of both ends; either end may be left open. */
export const range = z
  .strictObject({ of: reference, from: bound.optional(), to: bound.optional() })
  .refine(({ from, to }) => from !== undefined || to !== undefined, { error: "a range needs from or to" })
export type Range = z.infer<typeof range>

/** What something is limited to: paths and ranges, any of within a dimension or measure and all of across them, or a predicate over paths. */
export const when = z.union([distinct(z.array(z.union([reference, range])).min(1)), PredicateNodeSchema])
export type When = z.infer<typeof when>

const earliestYear = 1900
const latestYear = 2100
const year = z.int().min(earliestYear).max(latestYear)

/** One declared field of a kind, dimension, configuration or relationship. */
const fieldDefinition = z.strictObject({
  type: z.enum(["text", "integer", "number", "year", "period", "date", "boolean", "choice", "url"]),
  required: z.boolean().optional(),
  list: z.boolean().optional(),
  choices: names.optional(),
})
export type FieldDefinition = z.infer<typeof fieldDefinition>

const fieldDefinitions = z.record(slug.or(z.string().regex(/^[a-z][A-Za-z0-9]*$/)), fieldDefinition)

const valueSchemas: Record<Exclude<FieldDefinition["type"], "choice">, z.ZodType> = {
  text,
  integer: z.int(),
  number: z.number(),
  year,
  period,
  date: z.iso.date(),
  boolean: z.boolean(),
  url: webUrl,
}

/** A value the sources disagree about: each value said, with who says it. */
function disputed(value: z.ZodType): z.ZodType {
  const said = z.strictObject({ value, sources: sources.min(1) })

  return z.strictObject({ disputed: distinct(z.array(said).min(2), (entry) => JSON.stringify(entry.value)) })
}

/** A field holds one value, or every value its sources give it. */
const orDisputed = (value: z.ZodType): z.ZodType => z.union([value, disputed(value)])

/** Reads a disputed field, whatever its values are. */
export const disputedEntries = z.strictObject({ disputed: z.array(z.strictObject({ value: z.unknown(), sources })) })

/** The schemas of declared fields, by name. */
export function fieldShape(definitions: Readonly<Record<string, FieldDefinition>> = {}): Record<string, z.ZodType> {
  return Object.fromEntries(
    Object.entries(definitions).map(([name, { type, required, list, choices }]) => {
      const value = type === "choice" ? z.enum(choices ?? []) : valueSchemas[type]
      const field = orDisputed(list === true ? distinct(z.array(value).min(1)) : value)

      return [name, required === true ? field : field.optional()]
    }),
  )
}

export const kindDefinition = z.strictObject({
  type: z.literal("kind"),
  name: text,
  /** Whether things are fitted to it, so that its pages say what applies. */
  host: z.boolean().optional(),
  /** The word put before an item's "code" where a condition names it, such as "option" for "option 527". */
  codeWord: text.optional(),
  /** How to call one of its items where it is one part of a whole, with each field's name in braces where its value goes. */
  label: text.optional(),
  /** Relationships a page of one of its items is expected to state, so that one with none says it is not established. */
  expects: z.array(reference).optional(),
  /** A host's places for things, and how many each takes at once. */
  positions: z.record(slug, z.strictObject({ name: text, holds: z.int().min(1) })).optional(),
  /** The positions its items take on a host, unless the item or the claim placing it says otherwise. */
  occupies: z.array(slug).optional(),
  /** Whether an item needs a source, or a tested report naming it. */
  sourced: z.boolean().optional(),
  fields: fieldDefinitions.optional(),
  dimensions: z.record(slug, z.strictObject({ name: text, fields: fieldDefinitions.optional() })).optional(),
  configuration: z.strictObject({ fields: fieldDefinitions.optional() }).optional(),
  /** What one unit of the kind has of its own, such as when it was built, which a "when" may bound. A record names one as "<item>/<measure>". */
  measures: z.record(slug, z.strictObject({ name: text, type: z.enum(["date", "serial", "number"]) })).optional(),
})
export type Kind = z.infer<typeof kindDefinition>

/**
 * What a relationship means for what can be had together. "requires": the subject cannot be had without the object. "excludes": neither can be had with the other.
 * "places": the subject goes on the object, a host, where its attributes are among those in "where"; the role "replaces" names what comes out for it.
 * "only": the subject can be had on the object only where the claim's "when" holds.
 * "records": the subject is something a unit of the object can have, which rules nothing out by itself but is asked about there.
 */
const effect = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("requires") }),
  z.strictObject({ type: z.literal("excludes") }),
  z.strictObject({ type: z.literal("only") }),
  z.strictObject({ type: z.literal("records") }),
  z.strictObject({ type: z.literal("places"), replaces: text.optional(), where: z.record(text, z.array(text).min(1)).optional() }),
])

const bounds = z.strictObject({ min: z.int().min(0).optional(), max: z.int().min(0).optional() })

export const relationDefinition = z.strictObject({
  type: z.literal("relation"),
  label: text,
  inverse: text,
  /** The field that states it, on whatever the subject role allows. Without one it is stated by a claim. */
  field: z.string().regex(/^(configurations\.\*\.)?[a-z][A-Za-z0-9]*$/).optional(),
  subject: text,
  object: text,
  effect: effect.optional(),
  roles: z.record(text, z.strictObject({ into: z.array(text).min(1), count: bounds.optional(), per: bounds.extend({
    /** The targets the least number is asked of, where not everything the role allows. */
    of: z.array(text).min(1).optional(),
  }).optional() })),
  unique: z.array(z.array(text).min(1)).optional(),
  symmetric: z.boolean().optional(),
  transitive: z.boolean().optional(),
  acyclic: z.boolean().optional(),
  /** A statement about a thing holds for its dimension values and configurations, so restating it there is an error. */
  inherited: z.boolean().optional(),
  /** Its statements report something of the host other than that a thing fits it, so a table gives their conditions and never "Yes". */
  conditionOnly: z.boolean().optional(),
  /** Its statements report things that hosts came with, not that each unit has each: rivals for a full position are not established. */
  reportsFitted: z.boolean().optional(),
  attributes: fieldDefinitions.optional(),
  evidence: z.strictObject({ required: z.boolean().optional(), allowed: names, sourced: names.optional(), tested: names.optional() }).optional(),
  distinct: z
    .array(
      z.strictObject({
        fields: z.array(text).min(1),
        per: z.literal("kind").optional(),
        /** The subjects the rule covers, where not all. */
        of: z.array(text).min(1).optional(),
        /** Relationships whose objects tell two subjects apart: two whose statements of one of them are about different things may match. */
        apart: z.array(reference).min(1).optional(),
      }),
    )
    .optional(),
  /** A "when" that requires a subject is only true of hosts recorded for it, so each host it names must be an object. */
  conditional: z.boolean().optional(),
  requires: PredicateNodeSchema.optional(),
  /** The role whose value the claim is limited to, beside its "when". */
  scope: text.optional(),
  /** Whether items are listed under the object of this relationship. */
  groups: z.boolean().optional(),
})
export type Relation = z.infer<typeof relationDefinition>

/** How an item's fields differ where the unit also has all of "when", such as a gearbox that an option changes. */
export const variations = z.array(z.strictObject({ when: z.array(reference).min(1), fields: z.record(z.string(), z.union([z.string(), z.number()])), sources })).min(1)

export const itemFields = {
  type: z.literal("item"),
  kind: reference,
  name: text,
  aliases: names.optional(),
  code: text.optional(),
  /** The positions it takes on a host, in place of its kind's; empty when it takes none. */
  occupies: distinct(z.array(slug)).optional(),
  notes: text.optional(),
  sources: sources.optional(),
  /** Set when the listed configurations are only some of those made, so that nothing is concluded from the list alone. */
  configurationsPartial: z.boolean().optional(),
  variations: variations.optional(),
}

export const issueFields = {
  type: z.literal("issue"),
  name: text,
  code: text.optional(),
  category: z.enum(["fault", "recall", "service-action", "bulletin"]).optional(),
  symptoms: orDisputed(names).optional(),
  causes: orDisputed(names).optional(),
  remedy: orDisputed(text).optional(),
  consequence: orDisputed(text).optional(),
  severity: orDisputed(text).optional(),
  /** What the account rests on, in the source's own terms. */
  evidence: orDisputed(text).optional(),
  /** How many things the authority says are affected. */
  affected: orDisputed(z.int().min(0)).optional(),
  /** When it was announced. */
  date: orDisputed(period).optional(),
  checks: names.optional(),
  warning: text.optional(),
  notes: text.optional(),
  sources: sources.optional(),
  when: when.optional(),
}

export const resourceFields = {
  type: z.literal("resource"),
  name: text,
  resourceType: z.enum(["manual", "wiring-diagram", "cad-model", "fitting-guide", "guide", "other"]),
  url: webUrl.optional(),
  reference: text.optional(),
  notes: text.optional(),
  sources: sources.optional(),
  when: when.optional(),
}

export const organisationFields = {
  type: z.literal("organisation"),
  name: text,
  aliases: names.optional(),
  url: webUrl.optional(),
  activity: z.enum(["breaker", "parts-network", "retailer", "specialist", "manufacturer", "publisher"]).optional(),
  location: text.optional(),
  notes: text.optional(),
  sources: sources.optional(),
}

/** The one unit something was actually tried on: what it was, and when it was built. */
const tested = z.strictObject({ of: z.array(reference).min(1), year: year.optional() })

export const claimFields = {
  type: z.literal("claim"),
  relation: reference,
  roles: z.record(text, references),
  name: text.optional(),
  date: z.iso.date().optional(),
  notes: text.optional(),
  sources: sources.optional(),
  when: when.optional(),
}

export const testedFields = { tested: tested.optional() }

/** What research learnt that is not a fact about the thing: what is missing, unread, reported by an owner, searched for in vain or disputed. */
export const noteFields = {
  type: z.literal("note"),
  name: text,
  noteType: z.enum(["gap", "unread-source", "owner-report", "empty-search", "conflict"]),
  text,
  date: z.iso.date().optional(),
  /** The values of a disagreement that no field holds. */
  values: disputed(text).optional(),
  sources: sources.optional(),
  when: when.optional(),
}

export const recordTypes = ["item", "claim", "issue", "resource", "organisation", "note"] as const
export type RecordType = (typeof recordTypes)[number]
export const definitionTypes = ["kind", "relation"] as const

/** The kinds a role allows may be "item", "dimension", "configuration", a record type, "kinds/<k>" or "kinds/<k>/dimensions/<d>". */
export function matches(node: Readonly<Pick<Node, "type" | "kind" | "dimension">>, owner: Pick<Node, "kind"> | undefined, into: readonly string[]): boolean {
  return into.some((target) => {
    if (target === node.type) return true
    if (node.type === "item") return target === node.kind

    return node.type === "dimension" && target === `${owner?.kind ?? ""}/dimensions/${node.dimension ?? ""}`
  })
}
