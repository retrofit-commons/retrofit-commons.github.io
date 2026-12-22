import assert from "node:assert/strict"
import { test } from "node:test"
import { jsonSchemas } from "./json-schema.ts"
import { loadModel } from "./model.ts"
import { type JsonFile, publishedSchemas, schemaProblems } from "./schema-lines.ts"
import { boats, repository } from "./test-support.ts"

const base = "https://retrofit-commons.github.io/schema/"
const address = (id: string): string => `${base}${id}.schema.json`

const emitted = (context: Parameters<typeof repository>[0]): Map<string, object> => publishedSchemas(jsonSchemas(loadModel(repository(context, boats))))

const file = (path: string, value: unknown): JsonFile => ({ path, content: JSON.stringify(value) })

void test("asks every file for a \"$schema\"", (context) => {
  assert.match(schemaProblems([file("data/a.json", { type: "note" })], emitted(context)).join("\n"), /data\/a\.json: has no "\$schema"/)
})

void test("rejects a \"$schema\" that names nothing known", (context) => {
  assert.match(schemaProblems([file("data/a.json", { $schema: address("nothing") })], emitted(context)).join("\n"), /data\/a\.json: unknown "\$schema"/)
})

void test("rejects a file its schema does not allow", (context) => {
  const problems = schemaProblems([file("data/m1.json", { $schema: address("kinds/motor"), type: "item", kind: "kinds/motor", name: "M1", colour: "red" })], emitted(context))
  assert.match(problems.join("\n"), /data\/m1\.json: .*additional/)
})

void test("accepts records, and the schema files of the tool configs", (context) => {
  const files = [
    file("data/m1.json", { $schema: address("kinds/motor"), type: "item", kind: "kinds/motor", name: "M1" }),
    file("data/kinds/motor.json", { $schema: address("kind"), type: "kind", name: "Motor" }),
    file("package.json", { $schema: "https://json.schemastore.org/package.json", name: "a" }),
  ]
  assert.deepEqual(schemaProblems(files, emitted(context)), [])
})

void test("has a schema for each way an item can be split", (context) => {
  const files = [
    file("data/items/acme/skiff/hull.json", { $schema: address("kinds/boat/hull"), short: { name: "Short" } }),
    file("data/items/acme/skiff/hull/short.json", { $schema: address("kinds/boat/hull/value"), name: "Short" }),
    file("data/items/acme/skiff/configurations.json", { $schema: address("kinds/boat/configurations"), a: { of: ["items/acme/m1"] } }),
    file("data/items/acme/skiff/configurations/a.json", { $schema: address("kinds/boat/configurations/value"), of: ["items/acme/m1"] }),
    file("data/items/acme.json", { $schema: address("records"), m1: { type: "item", kind: "kinds/motor", name: "M1" } }),
  ]
  assert.deepEqual(schemaProblems(files, emitted(context)), [])
})

void test("a split fragment is checked too", (context) => {
  assert.notDeepEqual(schemaProblems([file("data/items/acme/skiff/hull.json", { $schema: address("kinds/boat/hull"), short: {} })], emitted(context)), [])
})

void test("the loader rejects the schema of another part", (context) => {
  const root = repository(context, {
    ...boats,
    "items/acme/skiff/hull.json": { $schema: address("kinds/boat/hull/value"), wide: { name: "Wide" } },
  })
  assert.throws(() => loadModel(root), /names no schema/)
})

void test("the loader takes a split file's schema and merges the file", (context) => {
  const root = repository(context, {
    ...boats,
    "items/acme/skiff/hull.json": { $schema: address("kinds/boat/hull"), wide: { name: "Wide" } },
  })
  assert.ok(loadModel(root).nodes.has("items/acme/skiff/hull/wide"))
})
