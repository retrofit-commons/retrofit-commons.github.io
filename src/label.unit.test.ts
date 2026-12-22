import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { pageModel } from "./derive.ts"
import { labelOf, unlabelled } from "./label.ts"
import { loadModel, type Model } from "./model.ts"
import { boats, type Files, item, repository } from "./test-support.ts"
import { groupsOf, narrow } from "./unit.ts"

const skiff = "items/acme/skiff"
const tune = "items/acme/options/424"
const motor = (name: string, extra: object = {}): object => item("motor", name, { code: name, sources: ["https://example.com/a"], ...extra })

const files: Files = {
  ...boats,
  "kinds/motor.json": { type: "kind", name: "Motor", occupies: ["motor"], label: "{strokes}-stroke {drive}", fields: { strokes: { type: "integer" }, drive: { type: "text" } } },
  "kinds/option.json": { type: "kind", name: "Factory option", codeWord: "option" },
  "relations/recorded-on.json": { type: "relation", label: "recorded on", inverse: "has option", field: "recordedFor", subject: "option", object: "host", roles: { option: { into: ["kinds/option"] }, host: { into: ["item"] } } },
  "items/acme/options/424.json": item("option", "Sequential shift", { code: "424", recordedFor: skiff }),
  "items/acme/m1.json": motor("M1", { strokes: 2, drive: "outboard", variations: [{ when: [tune], fields: { drive: "jet" }, sources: ["https://example.com/a"] }] }),
  "items/acme/m2.json": motor("M2"),
  "items/acme/m3.json": motor("M3", { strokes: 2, drive: "outboard" }),
  "items/acme/skiff/index.json": item("boat", "Skiff", {
    hull: { long: { name: "Long" } },
    configurations: { one: { of: [`${skiff}/hull/long`, "items/acme/m1"] }, two: { of: [`${skiff}/hull/long`, "items/acme/m2"] }, three: { of: [`${skiff}/hull/long`, "items/acme/m3"] } },
  }),
}

const load = (context: TestContext): Model => loadModel(repository(context, files))
const titled = (model: Model, id: string): string => pageModel(model, `${skiff}/configurations/${id}`).title

void test("a kind's label names its items from their fields, and the stored name stands where a field is missing", (context) => {
  const model = load(context)
  assert.equal(labelOf(model, "items/acme/m1"), "2-stroke outboard")
  assert.equal(labelOf(model, "items/acme/m2"), "M2")
  assert.deepEqual(unlabelled(model), ["items/acme/m2"])
})

void test("labels that read the same are told apart by their names", (context) => {
  const model = load(context)
  assert.equal(titled(model, "one"), "Skiff: Long, 2-stroke outboard (M1)")
  assert.equal(titled(model, "two"), "Skiff: Long, M2")
  assert.deepEqual(groupsOf(model, skiff).find(({ key }) => key === "motor")?.choices.map(({ label }) => label), ["2-stroke outboard (M1)", "2-stroke outboard (M3)", "M2"])
})

void test("a chosen option changes the label it conditions", (context) => {
  const model = load(context)
  assert.equal(labelOf(model, "items/acme/m1", [tune]), "2-stroke jet")
  const unit = narrow(model, `${skiff}/configurations/one`, [tune])
  assert.equal(labelOf(unit.model, "items/acme/m1", [tune]), "2-stroke jet")
})

void test("a label and a variation may name only fields the kind declares, and things that exist", (context) => {
  assert.throws(() => loadModel(repository(context, { ...files, "kinds/motor.json": { type: "kind", name: "Motor", occupies: ["motor"], label: "{colour}" } })), /colour/)
  assert.throws(() => loadModel(repository(context, { ...files, "items/acme/m3.json": motor("M3", { variations: [{ when: ["items/acme/options/999"], fields: { drive: "jet" }, sources: ["https://example.com/a"] }] }) })), /999/)
  assert.throws(() => loadModel(repository(context, { ...files, "items/acme/m3.json": motor("M3", { variations: [{ when: [tune], fields: { colour: "red" }, sources: ["https://example.com/a"] }] }) })), /colour/)
})
