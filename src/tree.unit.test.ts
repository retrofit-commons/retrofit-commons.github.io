import assert from "node:assert/strict"
import { join } from "node:path"
import { test } from "node:test"
import { repository } from "./test-support.ts"
import { readTree } from "./tree.ts"

const read = (root: string): unknown => readTree(join(root, "data")).value

void test("a folder, a file and a key inside a file mean the same thing", (context) => {
  const whole = repository(context, { "items.json": { a: { x: { name: "X", body: { one: { name: "One" } } } } } })
  const folders = repository(context, { "items/a/x/index.json": { name: "X" }, "items/a/x/body.json": { one: { name: "One" } } })
  const leaves = repository(context, { "items/a/x.json": { name: "X" }, "items/a/x/body/one.json": { name: "One" } })
  assert.deepEqual(read(folders), read(whole))
  assert.deepEqual(read(leaves), read(whole))
})

void test("rejects a value defined twice, naming both files", (context) => {
  const root = repository(context, { "items/x.json": { name: "X" }, "items/x/index.json": { name: "Y" } })
  assert.throws(() => read(root), /items\/x\/name is defined in both data\/items\/x[^ ]*\.json and data\/items\/x[^ ]*\.json/)
})

void test("rejects a list split across files", (context) => {
  const root = repository(context, { "items/x.json": { list: ["a"] }, "items/x/list.json": ["b"] })
  assert.throws(() => read(root), /items\/x\/list is defined in both/)
})

void test("rejects a file that is not a slug or not a record file", (context) => {
  assert.throws(() => read(repository(context, { "items/My Thing.json": {} })), /My Thing\.json: name files and folders with slugs/)
  assert.throws(() => read(repository(context, { "items/x.txt": "" })), /x\.txt: unexpected/)
})

void test("reads a guide as a resource, titled by its heading", (context) => {
  const root = repository(context, { "items/x/fitting.md": "---json\n{ \"involves\": [] }\n---\n\n# Fitting it\n\nText.\n" })
  assert.deepEqual(read(root), { items: { x: { fitting: { involves: [], type: "resource", name: "Fitting it", resourceType: "guide" } } } })
})

void test("names the file that holds bad JSON", (context) => {
  assert.throws(() => read(repository(context, { "items/x.json": "{" })), /data\/items\/x\.json/)
})
