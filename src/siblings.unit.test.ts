import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { pageModel } from "./derive.ts"
import type { Phrase } from "./fits.ts"
import { loadModel, type Model } from "./model.ts"
import { changes, switcher } from "./siblings.ts"
import { boats, claim, type Files, item, relation, repository } from "./test-support.ts"

const skiff = "items/acme/skiff"
const config = (name: string): string => `${skiff}/configurations/${name}`

const files: Files = {
  ...boats,
  "relations/fits.json": relation({ effect: { type: "places" }, label: "fits", inverse: "takes", scope: "host", subject: "part", object: "host", roles: { part: { into: ["item"] }, host: { into: ["item"] } } }),
  "items/acme/skiff/index.json": item("boat", "Skiff", {
    configurationsPartial: true,
    hull: { short: { name: "Short" }, long: { name: "Long" } },
    era: { old: { name: "Old", from: 1990 } },
    configurations: {
      one: { of: [`${skiff}/hull/short`, "items/acme/m1", `${skiff}/era/old`] },
      two: { of: [`${skiff}/hull/short`, "items/acme/m2", `${skiff}/era/old`] },
      three: { of: [`${skiff}/hull/long`, "items/acme/m2"] },
    },
  }),
  "claims/radio.json": claim("fits", { part: "items/acme/radio", host: skiff }, { when: ["items/acme/m2"] }),
}

const load = (context: TestContext): Model => loadModel(repository(context, files))
const words = (parts: Phrase): string => parts.map((part) => (typeof part === "string" ? part : part.text)).join("")
const rows = (model: Model, id: string): string[] =>
  switcher(model, config(id)).map((row) => `${row.name}: ${row.options.map((option) => `${option.current ? "*" : ""}${option.label}${option.to === undefined ? ` (${words(option.why ?? [])})` : ""}${option.also.length === 0 ? "" : ` (also ${option.also.join(", ")})`}`).join(" | ")}`)

void test("each thing that varies has a row, with the current value marked and what else a choice changes", (context) => {
  const model = load(context)
  assert.deepEqual(rows(model, "one"), ["Hull: Long (also Era, Motor) | *Short", "Motor: *M1 | M2"])
})

void test("a value not recorded beside this one is offered with the reason, and a part not recorded is said to be so", (context) => {
  assert.deepEqual(rows(load(context), "three"), ["Hull: *Long | Short (also Era)", "Era: *Not established | Old (No recorded Long with Old)", "Motor: M1 (No recorded Long with M1) | *M2"])
})

void test("what changes between two configurations is what applies to one and not the other", (context) => {
  const model = load(context)
  const found = changes(model, config("one"), config("two"))
  assert.deepEqual([found.gained.map(({ text }) => text), found.lost.map(({ text }) => text)], [["Radio fits Skiff"], []])
  assert.deepEqual(changes(model, config("two"), config("three")), { gained: [], lost: [], reworded: [], newlyPossible: [], newlyRuledOut: [] })
})

void test("a dimension's page lists its configurations by only what differs between them", (context) => {
  const page = pageModel(load(context), `${skiff}/hull/short`)
  assert.deepEqual(page.compare.map(({ columns }) => columns), [["Motor"]])
  assert.deepEqual(page.compare[0]?.rows.map(({ values }) => values), [["M1"], ["M2"]])
})

void test("a page of a thing is set beside its siblings by only the facts that differ", (context) => {
  const made = loadModel(repository(context, { ...files, "items/acme/radio.json": item("extra", "Radio", { code: "R1" }), "items/acme/pump.json": item("extra", "Pump", { code: "P1" }) }))
  const [table] = pageModel(made, "items/acme/radio").compare
  assert.deepEqual([table?.columns, table?.rows.map(({ record, values }) => `${record.text} ${values.join(" ")}`)], [["Code"], ["Pump P1", "Radio R1"]])
})

void test("what changes includes an option recorded on the host that one of the two rules out", (context) => {
  const model = loadModel(
    repository(context, {
      ...files,
      "kinds/option.json": { type: "kind", name: "Option" },
      "relations/recorded-on.json": relation({ effect: { type: "records" }, field: "recordedFor", label: "recorded on", inverse: "has option", subject: "option", object: "host", roles: { option: { into: ["kinds/option"] }, host: { into: ["kinds/boat"] } } }),
      "relations/incompatible.json": relation({ effect: { type: "excludes" }, symmetric: true, label: "cannot go with", inverse: "cannot go with", subject: "first", object: "second", roles: { first: { into: ["item"] }, second: { into: ["item"] } } }),
      "items/acme/options/500.json": item("option", "Shifter", { recordedFor: skiff }),
      "claims/clash.json": claim("incompatible", { first: "items/acme/options/500", second: "items/acme/m2" }),
    }),
  )
  const found = changes(model, config("one"), config("two"))
  assert.deepEqual([found.newlyRuledOut.map(({ text }) => text), found.newlyPossible], [["Shifter"], []])
})

void test("a comparison shows only so many differing facts, and says how many more there are", (context) => {
  const shown = 12
  const extra = 3
  const names = Array.from({ length: shown + extra }, (_value, index) => `f${String(index)}`)
  const synth = (name: string, value: number) => item("synth", name, Object.fromEntries(names.map((field) => [field, value])))
  const kind = { type: "kind", name: "Synth", fields: Object.fromEntries(names.map((field) => [field, { type: "integer" }])) }
  const made = loadModel(repository(context, { ...files, "kinds/synth.json": kind, "items/acme/s1.json": synth("S1", 1), "items/acme/s2.json": synth("S2", 2) }))
  const [table] = pageModel(made, "items/acme/s1").compare
  assert.deepEqual([table?.columns.length, table?.rows.map(({ values }) => values.length), table?.moreColumns], [shown, [shown, shown], extra])
})

void test("a comparison names a value by itself and keeps its full title for what is asked about it", (context) => {
  const [table] = pageModel(load(context), `${skiff}/hull/short`).compare
  assert.deepEqual(table?.rows.map(({ name, record }) => record.text === `Skiff: ${name}`), [true, true])
})

void test("an item's page lists its own values without repeating its title", (context) => {
  const listed = pageModel(load(context), skiff).links.find(({ heading }) => heading === "Hull")
  assert.deepEqual(listed?.items.map(({ text }) => text).sort(), ["Long", "Short"])
})
