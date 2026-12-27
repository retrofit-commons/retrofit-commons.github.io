import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { listing, pageModel } from "./derive.ts"
import type { Phrase } from "./fits.ts"
import { loadModel, type Model } from "./model.ts"
import { boats, claim, type Files, item, relation, repository } from "./test-support.ts"

const skiff = "items/acme/skiff"
const radio = "items/acme/radio"
const pump = "items/acme/pump"
const code = "items/acme/options/500"

const files: Files = {
  ...boats,
  "kinds/option.json": { type: "kind", name: "Factory option", codeWord: "option" },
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

void test("a record nothing limits says that no limit is recorded", (context) => {
  const model = load(context, { "claims/a.json": goes(radio) })
  assert.equal(fits(model, skiff), "No limit recorded")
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

void test("a configuration silent on what a record asks about says so", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: ["items/acme/m2"] }) })
  assert.equal(fits(model, skiff), "M2 only")
  assert.equal(fits(model, `${skiff}/configurations/long-new`), "Yes")
  assert.equal(fits(model, `${skiff}/configurations/long-bare`), "M2 only; Motor not established")
})

void test("what a page already settles is not repeated", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [`${skiff}/hull/long`, pump] }) })
  assert.equal(fits(model, `${skiff}/hull/long`), "Needs Pump")
})

void test("the word depends is never in what a page shows", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [pump] }) })
  for (const id of model.nodes.keys()) for (const table of pageModel(model, id).tables) for (const row of table.rows) assert.doesNotMatch(words(row.fits), /depends/i)
})

void test("several limits on one thing are alternatives", (context) => {
  const only = relation({ effect: { type: "only" }, scope: "host", subject: "thing", object: "host", roles: { thing: { into: ["item"] }, host: { into: ["item"] } } })
  const limit = (hull: string): object => claim("only", { thing: radio, host: skiff }, { when: [`${skiff}/hull/${hull}`] })
  const model = load(context, { "relations/only.json": only, "claims/a.json": goes(radio), "claims/b.json": limit("long"), "claims/c.json": limit("short") })
  assert.equal(fits(model, skiff), "Long or Short")
})

void test("a page says nothing of the other hosts a record covers", (context) => {
  const punt = "items/acme/punt"
  const issue = { type: "issue", name: "Leak", when: [`${skiff}/hull/long`, `${punt}/hull/flat`] }
  const model = load(context, {
    "relations/applies-to.json": relation({ field: "when", inherited: true, subject: "from", object: "to", roles: { from: { into: ["claim", "issue", "resource", "note"] }, to: { into: ["item", "dimension"] } } }),
    "items/acme/punt.json": item("boat", "Punt", { hull: { flat: { name: "Flat" } } }),
    "issues/leak.json": issue,
  })
  assert.equal(fits(model, skiff, "/issues/leak"), "Long only")
  const [listed] = listing(model, "issue")
  assert.equal(listed === undefined ? undefined : words(listed.fits), "Skiff, Punt: Long, Flat")
})

void test("a requirement with its own condition is stated with it", (context) => {
  const model = load(context, { "claims/a.json": goes(radio), "claims/b.json": claim("requires", { dependent: radio, needed: code }, { when: [`${skiff}/hull/long`] }) })
  assert.equal(fits(model, skiff), "Needs option 500 where Long")
  assert.equal(fits(model, `${skiff}/hull/short`), "Yes")
})

void test("a page of a kind that expects a statement says when it is not established", (context) => {
  const offered = relation({ label: "availability", inverse: "option availability", scope: "host", subject: "thing", object: "host", roles: { thing: { into: ["item"] }, host: { into: ["item"] } }, attributes: { status: { type: "text" } } })
  const kind = { type: "kind", name: "Factory option", codeWord: "option", expects: ["relations/availability"] }
  const table = (model: Model): { note: string | undefined; rows: number } | undefined => {
    const found = pageModel(model, code).tables.find(({ heading }) => heading === "Availability")

    return found === undefined ? undefined : { note: found.note, rows: found.rows.length }
  }
  assert.deepEqual(table(load(context, { "relations/availability.json": offered, "kinds/option.json": kind })), { note: "Not established.", rows: 0 })
  const stated = { "relations/availability.json": offered, "kinds/option.json": kind, "claims/a.json": claim("availability", { thing: code, host: skiff }, { status: "optional" }) }
  assert.deepEqual(table(load(context, stated)), { note: "Not established for any other market, edition or variant.", rows: 1 })
})

void test("a part's own page names the hosts plainly, each with its own limits", (context) => {
  const punt = "items/acme/punt"
  const model = load(context, {
    "items/acme/punt.json": item("boat", "Punt", { hull: { flat: { name: "Flat" } } }),
    "claims/a.json": goes(radio, { when: [`${skiff}/hull/long`] }),
    "claims/b.json": claim("fits", { part: radio, host: punt }),
  })
  assert.equal(fits(model, radio), "Skiff, Long only")
  assert.equal(fits(model, radio, "/claims/b"), "Punt only")
})

void test("a relation that only states a condition gives no yes", (context) => {
  const offered = relation({ label: "availability", inverse: "option availability", conditionOnly: true, scope: "host", subject: "thing", object: "host", roles: { thing: { into: ["item"] }, host: { into: ["item"] } }, attributes: { status: { type: "choice", choices: ["not-offered"] } } })
  const model = load(context, { "relations/availability.json": offered, "claims/a.json": claim("availability", { thing: code, host: skiff }, { status: "not-offered", when: [`${skiff}/hull/long`] }) })
  assert.equal(fits(model, `${skiff}/hull/long`), "No limit recorded")
  const [row] = pageModel(model, skiff).tables.flatMap(({ rows }) => rows)
  assert.deepEqual(row?.says, { Status: "not offered" })
})

void test("a list words a claim as its host's page does, and says nothing of where a claim about no host fits", (context) => {
  const model = load(context, { "claims/a.json": goes(radio), "claims/b.json": claim("requires", { dependent: radio, needed: code }) })
  const listed = new Map(listing(model, "claim").map((entry) => [entry.record.link, words(entry.fits)]))
  assert.equal(listed.get("/claims/a"), "Needs option 500")
  assert.equal(listed.get("/claims/b"), "")
})

void test("a choice the page already meets is dropped whole, not turned into the other half", (context) => {
  const model = load(context, { "claims/a.json": goes(radio, { when: [`${skiff}/hull/long`, `${skiff}/hull/short`, `${skiff}/era/new`] }) })
  assert.equal(fits(model, `${skiff}/hull/long`), "New only")
  assert.equal(fits(model, `${skiff}/configurations/long-new`), "Yes")
})
