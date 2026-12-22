import { z } from "zod"
import { claimFields, itemFields, kindDefinition, reference, references, relationDefinition, source, sources, webUrl, when } from "./definitions.ts"
import { claimSchema, itemSchema, type Model, recordSchema } from "./model.ts"
import { siteUrl } from "./social.ts"

const base = `${siteUrl}/schema/`
const address = (id: string): string => `${base}${id}.schema.json`

/**
 * The JSON Schema of every record type, declared kind and declared relationship, by the path it is published at under `/schema/`.
 * Each refers to the others by those addresses.
 */
export function jsonSchemas({ kinds, relations }: Model): Map<string, object> {
  const registry = z.registry<{ id: string }>()
  for (const [id, schema] of Object.entries({ "types/reference": reference, "types/references": references, "types/url": webUrl, "types/source": source, "types/sources": sources, "types/when": when })) registry.add(schema, { id })
  // A record file may name its schema, so each record schema allows the line.
  const record = (id: string, schema: z.ZodObject): void => {
    registry.add(schema.extend({ $schema: z.literal(address(id)).optional() }), { id })
  }
  registry.add(kindDefinition.extend({ $schema: z.literal(address("kind")).optional() }), { id: "kind" })
  registry.add(relationDefinition.extend({ $schema: z.literal(address("relation")).optional() }), { id: "relation" })
  // What any claim or item has, whatever its relationship or kind adds.
  record("claim", z.looseObject(claimFields))
  record("item", z.looseObject(itemFields))
  for (const type of ["issue", "resource", "organisation", "note"] as const) record(type, recordSchema(type, relations))
  for (const [id, kind] of kinds) record(id, itemSchema(id, kind, relations))
  for (const [id, relation] of relations) record(id, claimSchema(relation))

  const { schemas } = z.toJSONSchema(registry, { uri: address })

  // Zod gathers what several schemas share under a name of its own, without an "$id".
  return new Map(Object.entries(schemas).map(([id, schema]) => [`${id}.schema.json`, { $id: address(id), ...schema }]))
}
