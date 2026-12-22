import assert from "node:assert/strict"
import { test } from "node:test"
import { documentSchema, fitmentSchema, hostSchema, partSchema, schemas } from "./schema.ts"

const fitment = {
  part: "example-part",
  host: "example-x1",
  year: 2004,
  options: [],
  result: "works",
  evidence: "fitted",
  date: "2026-01-31",
  sources: [],
}

void test("accepts a fitted report without a source", () => {
  assert.equal(fitmentSchema.safeParse(fitment).success, true)
})

void test("requires a source for second-hand evidence", () => {
  for (const evidence of ["documented", "vendor-claim"]) {
    assert.equal(fitmentSchema.safeParse({ ...fitment, evidence }).success, false)
  }
})

void test("rejects unknown fields", () => {
  assert.equal(fitmentSchema.safeParse({ ...fitment, registration: "x" }).success, false)
})

const host = { kind: "car", make: "Example", model: "X1", aliases: [] }
const part = { name: "Example", category: "cable", manufacturer: "Example", sources: [] }
const document = { title: "Guide", kind: "manual", publisher: "Example", hosts: ["example-x1"], source: "https://example.com/guide" }
const valid = { host, part, fitment, document }
const types = ["host", "part", "fitment", "document"] as const

void test("accepts only the record type's own $schema", () => {
  assert.deepEqual(Object.keys(schemas), types)
  for (const type of types) {
    const accepts = ($schema: string): boolean => schemas[type].safeParse({ ...valid[type], $schema }).success
    for (const other of types) {
      assert.equal(accepts(`https://retrofit-commons.github.io/schema/${other}.schema.json`), other === type, `${type} given ${other}`)
    }
    assert.equal(accepts("https://example.com/schema.json"), false)
  }
})

void test("rejects a value repeated in a list", () => {
  const url = "https://example.com/a"
  for (const [schema, record] of [
    [hostSchema, { ...host, aliases: ["E 280", "e280"] }],
    [partSchema, { ...part, partNumbers: ["A-1", "a1"] }],
    [partSchema, { ...part, sources: [url, url] }],
    [fitmentSchema, { ...fitment, options: ["612", "612 "] }],
    [fitmentSchema, { ...fitment, sources: [url, url] }],
    [documentSchema, { ...document, hosts: ["example-x1", "example-x1"] }],
  ] as const) {
    assert.equal(schema.safeParse(record).success, false, JSON.stringify(record))
  }
})

void test("accepts only web addresses as sources", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,x", "file:///etc/hosts"]) {
    assert.equal(partSchema.safeParse({ ...part, sources: [url] }).success, false, url)
    assert.equal(fitmentSchema.safeParse({ ...fitment, sources: [url] }).success, false, url)
    assert.equal(documentSchema.safeParse({ ...document, source: url }).success, false, url)
  }
})
