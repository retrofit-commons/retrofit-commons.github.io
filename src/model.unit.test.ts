import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { loadModel } from "./model.ts"
import { boats, type Files, item, relation, repository, vocabulary } from "./test-support.ts"

const fails = (context: TestContext, files: Files, message: Readonly<RegExp>): void => {
  assert.throws(() => loadModel(repository(context, { ...boats, ...files })), message)
}

void test("loads items of a kind the code has never heard of", (context) => {
  const model = loadModel(repository(context, boats))
  assert.equal(model.records.get("items/acme/skiff")?.type, "item")
  assert.equal(model.nodes.get("items/acme/skiff/hull/short")?.name, "Short")
})

void test("a new kind is one file and no code", (context) => {
  const files = { "kinds/synth.json": { type: "kind", name: "Synth", fields: { voices: { type: "integer", required: true } } }, "items/acme/s1.json": item("synth", "S1", { voices: 8 }) }
  assert.equal(loadModel(repository(context, { ...vocabulary, ...files })).records.size, 1)
})

void test("checks an item against its kind, naming the file", (context) => {
  const sources = ["https://example.com"]
  fails(context, { "items/acme/w.json": item("widget", "W", { sources }) }, /data\/items\/acme\/w\.json[^]*watts/)
  fails(context, { "items/acme/w.json": item("widget", "W", { watts: "ten", sources }) }, /watts/)
  fails(context, { "items/acme/x.json": item("motor", "X", { colour: "red" }) }, /colour/)
  fails(context, { "items/acme/x.json": item("motor", "X", { hull: { a: { name: "A" } } }) }, /hull/)
  fails(context, { "items/acme/x.json": item("nothing", "X") }, /unknown kind kinds\/nothing/)
})

void test("checks each dimension value against the kind", (context) => {
  fails(context, { "items/acme/b.json": item("boat", "B", { era: { x: { name: "X" } } }) }, /from/)
})

void test("a kind that needs sources rejects an item with none", (context) => {
  fails(context, { "items/acme/w.json": item("widget", "W", { watts: 1 }) }, /needs a source/)
})

void test("rejects a reference to nothing", (context) => {
  fails(context, { "items/acme/b.json": item("boat", "B", { configurations: { one: { of: ["items/acme/missing"] } } }) }, /unknown reference items\/acme\/missing/)
})

void test("rejects a reference no relation declares", (context) => {
  fails(context, { "items/acme/x.json": item("motor", "X", { notes: "items/acme/m1" }) }, /no relation declares/)
})

void test("accepts a relationship added as one data file", (context) => {
  const files = {
    "relations/successor.json": relation({ field: "successor", subject: "from", object: "to", roles: { from: { into: ["kinds/motor"] }, to: { into: ["kinds/motor"] } } }),
    "items/acme/m3.json": item("motor", "M3", { successor: "items/acme/m1" }),
  }
  const model = loadModel(repository(context, { ...boats, ...files }))
  assert.ok(model.edges.some((edge) => edge.relation === "relations/successor" && edge.roles.to?.[0] === "items/acme/m1"))
})

void test("lets records sit in the folder of the thing they are about", (context) => {
  const files = { "items/acme/skiff/issues/leak.json": { type: "issue", name: "Leak", when: ["items/acme/skiff"] } }
  const model = loadModel(repository(context, { ...boats, ...files }))
  assert.equal(model.records.get("items/acme/skiff/issues/leak")?.type, "issue")
})

void test("accepts only web addresses", (context) => {
  fails(context, { "items/acme/x.json": item("motor", "X", { sources: ["javascript:alert(1)"] }) }, /sources/)
})

void test("rejects two configurations or dimension values that say the same", (context) => {
  fails(context, { "items/acme/b.json": item("boat", "B", { hull: { a: { name: "Long" }, b: { name: "long" } } }) }, /same name/)
  fails(context, { "items/acme/b.json": item("boat", "B", { configurations: { a: { of: ["items/acme/m1"] }, b: { of: ["items/acme/m1"] } } }) }, /same configuration/)
})

void test("rejects two organisations with one name or address", (context) => {
  const one = { type: "organisation", name: "Acme", url: "https://example.com" }
  fails(context, { "organisations/a.json": one, "organisations/b.json": { ...one, url: "https://example.org" } }, /same organisation name/)
  fails(context, { "organisations/a.json": one, "organisations/b.json": { ...one, name: "Other" } }, /same organisation url/)
})

void test("rejects two resources with one title and address", (context) => {
  const one = { type: "resource", name: "Manual", resourceType: "manual", url: "https://example.com/m" }
  fails(context, { "resources/a.json": one, "resources/b.json": one }, /same title and address/)
})
