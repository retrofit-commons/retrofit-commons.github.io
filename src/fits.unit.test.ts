import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { pageModel } from "./derive.ts"
import type { Phrase } from "./fits.ts"
import { loadModel, type Model } from "./model.ts"
import { boats, claim, type Files, item, relation, repository } from "./test-support.ts"

const skiff = "items/acme/skiff"
const radio = "items/acme/radio"
const pump = "items/acme/pump"
const code = "items/acme/options/500"

const files: Files = {
  ...boats,
  "kinds/option.json": { type: "kind", name: "Factory option" },
  "relations/fits.json": relation({ effect: { type: "places" }, label: "fits", inverse: "takes", scope: "host", subject: "part", object: "host", roles: { part: { into: ["item"] }, host: { into: ["item"] } } }),
  "relations/requires.json": relation({ effect: { type: "requires" }, label: "requires", inverse: "required by", subject: "dependent", object: "needed", roles: { dependent: { into: ["item"] }, needed: { into: ["item"] } } }),
  "items/acme/options/500.json": item("option", "Aerial", { code: "500" }),
  "items/acme/skiff/index.json": item("boat", "Skiff", {
    hull: { short: { name: "Short" }, long: { name: "Long" } },
    era: { old: { name: "Old", from: 1990 }, new: { name: "New", from: 2000 } },
    configurations: {
      "short-old": { of: [`${skiff}/hull/short`, `${skiff}/era/old`, "items/acme/m1"] },
      "long-new": { of: [`${skiff}/hull/long`, `${skiff}/era/new`, "items/acme/m2"] },
      "long-bare": { of: [`${skiff}/hull/long`] },
    },
  }),
}

const words = (parts: Phrase): string => parts.map((part) => (typeof part === "string" ? part : part.text)).join("")

function load(context: TestContext, extra: Files): Model {
  return loadModel(repository(context, { ...files, ...extra }))
}

const fits = (model: Model, id: string, record = "/claims/a"): string | undefined => {
  const row = pageModel(model, id).tables.flatMap(({ rows }) => rows).find((each) => each.record.link === record)

  return row === undefined ? undefined : words(row.fits)
}

const goes = (part: string, extra: object = {}): object => claim("fits", { part, host: skiff }, extra)

void test("a record nothing limits applies to all variants", (context) => {
  const model = load(context, { "claims/a.json": goes(radio) })
  assert.equal(fits(model, skiff), "All variants")
  assert.equal(fits(model, `${skiff}/hull/long`), "Yes")
})

void test("browsing states the condition, and gives no verdict", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [`${skiff}/hull/long`] }) })
  assert.equal(fits(model, skiff), "Long only")
  assert.equal(fits(model, `${skiff}/hull/long`), "Yes")
  assert.equal(fits(model, `${skiff}/hull/short`), undefined)
})

void test("alternatives read with or, and dimensions one after another", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [`${skiff}/hull/long`, `${skiff}/hull/short`, `${skiff}/era/new`] }) })
  assert.equal(fits(model, skiff), "Long or Short, New")
})

void test("a part that requires an option says which it needs", (context) => {
  const model = load(context, { "claims/a.json": goes(radio), "claims/b.json": claim("requires", { dependent: radio, needed: code }) })
  assert.equal(fits(model, skiff), "Needs option 500")
  assert.equal(fits(model, `${skiff}/hull/long`), "Needs option 500")
})

void test("a narrowed unit whose facts are silent states the condition", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: ["items/acme/m2"] }) })
  assert.equal(fits(model, skiff), "M2 only")
  assert.equal(fits(model, `${skiff}/configurations/long-new`), "Yes")
  assert.equal(fits(model, `${skiff}/configurations/long-bare`), "M2 only")
})

void test("what a page already settles is not repeated", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [`${skiff}/hull/long`, pump] }) })
  assert.equal(fits(model, `${skiff}/hull/long`), "Needs Pump")
})

void test("the word depends is never in what a page shows", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [pump] }) })
  for (const id of model.nodes.keys()) for (const table of pageModel(model, id).tables) for (const row of table.rows) assert.doesNotMatch(words(row.fits), /depends/i)
})
