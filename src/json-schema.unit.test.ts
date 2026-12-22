import assert from "node:assert/strict"
import { test } from "node:test"
import { jsonSchemas } from "./json-schema.ts"
import { loadModel } from "./model.ts"
import { boats, repository } from "./test-support.ts"

const base = "https://retrofit-commons.github.io/schema/"

/** Every "$ref" anywhere in a schema. */
function refs(value: unknown): string[] {
  if (typeof value !== "object" || value === null) return []

  return Object.entries(value).flatMap(([key, entry]: [string, unknown]) => (key === "$ref" && typeof entry === "string" ? [entry] : refs(entry)))
}

const emitted = (context: Parameters<typeof repository>[0]): Map<string, object> => jsonSchemas(loadModel(repository(context, boats)))

void test("emits one schema per record type, kind and relationship", (context) => {
  const files = emitted(context)
  for (const file of ["claim", "issue", "resource", "organisation", "kind", "relation", "kinds/boat", "relations/applies-to"]) assert.ok(files.has(`${file}.schema.json`), file)
})

void test("names each schema by its address", (context) => {
  for (const [file, schema] of emitted(context)) assert.equal("$id" in schema ? schema.$id : undefined, `${base}${file}`)
})

void test("every $ref resolves to an emitted file", (context) => {
  const files = emitted(context)
  const found = [...files].flatMap(([file, schema]) => refs(schema).map((ref) => ({ file, ref })))
  assert.ok(found.some(({ ref }) => ref.startsWith(base)), "no schema refers to another")
  for (const { file, ref } of found) {
    const [target = ""] = ref.split("#")
    if (target !== "") assert.ok(files.has(target.slice(base.length)), `${file} refers to ${ref}`)
  }
})
