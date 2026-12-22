import { z } from "zod"
import { claimFields, itemFields, kindDefinition, reference, references, relationDefinition, source, sources, webUrl, when } from "./definitions.ts"
import { claimSchema, configurationSchema, dimensionSchema, itemSchema, type Model, recordSchema } from "./model.ts"
import { siteUrl } from "./social.ts"

const base = `${siteUrl}/schema/`
const address = (id: string): string => `${base}${id}.schema.json`

type Register = (id: string, schema: z.ZodType) => void

/** Schemas for the parts of an item a file may hold on its own: a dimension or the configurations, and one value of either. */
function splitSchemas({ kinds, relations }: Pick<Model, "kinds" | "relations">, record: Register): void {
  for (const [id, kind] of kinds) {
    const parts = [...Object.keys(kind.dimensions ?? {}).map((dimension) => [dimension, dimensionSchema(id, kind, dimension, relations)] as const), ["configurations", configurationSchema(kind, relations)] as const]
    for (const [part, value] of parts) {
      record(`${id}/${part}`, z.record(z.string(), value))
      record(`${id}/${part}/value`, value)
    }
  }
}

/** A file that holds several records by the keys of their paths: each entry is a whole record, or a further map of them. */
function recordsSchema(ids: readonly string[]): object {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    properties: { $schema: { type: "string", const: address("records") } },
    additionalProperties: { anyOf: [...ids, "records"].map((id) => ({ $ref: address(id) })) },
  }
}

/**
 * The JSON Schema of every record type, declared kind and declared relationship, by the path it is published at under `/schema/`.
 * Each refers to the others by those addresses.
 */
export function jsonSchemas({ kinds, relations }: Model): Map<string, object> {
  const registry = z.registry<{ id: string }>()
  for (const [id, schema] of Object.entries({ "types/reference": reference, "types/references": references, "types/url": webUrl, "types/source": source, "types/sources": sources, "types/when": when })) registry.add(schema, { id })
  // A record file may name its schema, so each record schema allows the line.
  const record = (id: string, schema: z.ZodType): void => {
    const line = z.literal(address(id)).optional()
    // A map is named by its "$schema" line beside its keys, which every other key of it is checked against.
    if (schema instanceof z.ZodRecord) registry.add(z.object({ $schema: line }).catchall(schema.valueType), { id })
    else if (schema instanceof z.ZodObject) registry.add(schema.extend({ $schema: line }), { id })
    else throw new Error(`${id}: not an object or a map`)
  }
  registry.add(kindDefinition.extend({ $schema: z.literal(address("kind")).optional() }), { id: "kind" })
  registry.add(relationDefinition.extend({ $schema: z.literal(address("relation")).optional() }), { id: "relation" })
  // What any claim or item has, whatever its relationship or kind adds.
  record("claim", z.looseObject(claimFields))
  record("item", z.looseObject(itemFields))
  for (const type of ["issue", "resource", "organisation", "note"] as const) record(type, recordSchema(type, relations))
  for (const [id, kind] of kinds) record(id, itemSchema(id, kind, relations))
  for (const [id, relation] of relations) record(id, claimSchema(relation))

  // The schemas of whole records, before the parts and maps that are not records themselves.
  const whole = ["kind", "relation", "issue", "resource", "organisation", "note", ...kinds.keys(), ...relations.keys()]
  splitSchemas({ kinds, relations }, record)
  const { schemas } = z.toJSONSchema(registry, { uri: address })

  // Zod gathers what several schemas share under a name of its own, without an "$id".
  return new Map(Object.entries({ ...schemas, records: recordsSchema(whole) }).map(([id, schema]) => [`${id}.schema.json`, { $id: address(id), ...schema }]))
}
