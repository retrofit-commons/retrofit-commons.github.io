import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { z } from "zod"
import { when as whenSchema } from "./definitions.ts"
import { pageModel } from "./derive.ts"
import { loadModel } from "./model.ts"
import { boats, claim, type Files, has, item, repository } from "./test-support.ts"
import { applicability } from "./when.ts"

const url = "https://example.com/a"
const radio = "items/acme/radio"
const skiff = "items/acme/skiff"

void test("a source may say its title, when it was read and where it is archived", (context) => {
  const detail = { url, title: "A page", retrieved: "2026-12-01", archive: "https://web.archive.org/web/20261201000000/https://example.com/a" }
  const model = loadModel(repository(context, { ...boats, "items/acme/x.json": item("motor", "X", { sources: [detail, "https://example.com/b"] }) }))
  assert.deepEqual(pageModel(model, "items/acme/x").sources, [detail, { url: "https://example.com/b" }])
  assert.throws(() => loadModel(repository(context, { ...boats, "items/acme/x.json": item("motor", "X", { sources: [url, { url, title: "A" }] }) })), /repeats/)
  assert.throws(() => loadModel(repository(context, { ...boats, "items/acme/x.json": item("motor", "X", { sources: [{ url, retrieved: "soon" }] }) })), /sources/)
})

void test("a field whose sources disagree holds every value with who says it, and shows as a conflict", (context) => {
  const disputed = [
    { value: 100, sources: [url] },
    { value: 110, sources: ["https://example.com/b"] },
  ]
  const widget = (watts: unknown): Files => ({ ...boats, "items/acme/w.json": item("widget", "W", { watts, sources: [url] }) })
  const facts = pageModel(loadModel(repository(context, widget({ disputed }))), "items/acme/w").facts
  assert.deepEqual(facts, [{ label: "Watts", files: ["data/items/acme/w.json"], value: "Sources disagree", disputed: [{ value: "100", sources: [{ url }] }, { value: "110", sources: [{ url: "https://example.com/b" }] }] }])
  assert.throws(() => loadModel(repository(context, widget({ disputed: [disputed[0]] }))), /watts/)
  assert.throws(() => loadModel(repository(context, widget({ disputed: [disputed[0], { value: 100, sources: ["https://example.com/b"] }] }))), /repeats/)
  assert.throws(() => loadModel(repository(context, widget({ disputed: [disputed[0], { value: "much", sources: [url] }] }))), /watts/)
  assert.throws(() => loadModel(repository(context, widget({ disputed: [disputed[0], { value: 110 }] }))), /watts/)
})

void test("an attribute of a claim can be disputed too", (context) => {
  const files = {
    ...boats,
    "relations/link.json": { type: "relation", label: "to", inverse: "from", subject: "from", object: "to", roles: { from: { into: ["item"] }, to: { into: ["item"] } }, attributes: { result: { type: "choice", choices: ["works", "fails"], required: true } } },
    "claims/a.json": claim("link", { from: radio, to: skiff }, { result: { disputed: [{ value: "works", sources: [url] }, { value: "fails", sources: ["https://example.com/b"] }] } }),
  }
  const model = loadModel(repository(context, files))
  assert.equal(pageModel(model, radio).tables[0]?.rows[0]?.says.Result, "disputed: works or fails")
})

const measured: Files = {
  ...boats,
  "kinds/boat.json": {
    type: "kind",
    name: "Boat",
    host: true,
    positions: { motor: { name: "Motor", holds: 1 } },
    dimensions: { hull: { name: "Hull" }, era: { name: "Era", fields: { from: { type: "period", required: true } } } },
    configuration: { fields: { from: { type: "year" } } },
    measures: { built: { name: "Build date", type: "date" }, serial: { name: "Serial", type: "serial" }, hours: { name: "Hours", type: "number" } },
  },
  "items/acme/skiff/index.json": item("boat", "Skiff", { hull: { short: { name: "Short" }, long: { name: "Long" } }, era: { old: { name: "Old", from: "1990-03" }, new: { name: "New", from: "2000-09-15" } } }),
  "items/acme/punt.json": item("boat", "Punt"),
}
const built = `${skiff}/built`
const serial = `${skiff}/serial`
const recall = (when: unknown): Files => ({ ...measured, "issues/r.json": { type: "issue", name: "Recall", when } })
const applies = (context: TestContext, when: unknown, at: string, facts?: Record<string, number | string>): string => {
  const model = loadModel(repository(context, recall(when)))
  const data = z.object({ when: whenSchema }).parse(model.nodes.get("issues/r")?.data)

  return applicability(model, data.when, at, facts)
}

void test("a build-date window is three-valued, to the day", (context) => {
  const window = [{ of: built, from: "2010-03", to: "2011-08" }]
  assert.equal(applies(context, window, skiff), "depends")
  assert.equal(applies(context, window, skiff, { [built]: "2010-03-01" }), "yes")
  assert.equal(applies(context, window, skiff, { [built]: "2011-08-31" }), "yes")
  assert.equal(applies(context, window, skiff, { [built]: "2011-09-01" }), "no")
  assert.equal(applies(context, window, "items/acme/punt", { [built]: "2010-05-01" }), "no")
  assert.equal(applies(context, [{ of: built, from: "2010" }, { of: built, to: "1999" }], skiff, { [built]: "2005-01-01" }), "no")
})

void test("serial ranges compare identifiers of one length, and leave others unknown", (context) => {
  const range = [{ of: serial, from: "A100", to: "B050" }]
  assert.equal(applies(context, range, skiff), "depends")
  assert.equal(applies(context, range, skiff, { [serial]: "A999" }), "yes")
  assert.equal(applies(context, range, skiff, { [serial]: "B051" }), "no")
  assert.equal(applies(context, range, skiff, { [serial]: "A1000" }), "depends")
  assert.equal(applies(context, [{ of: `${skiff}/hours`, from: 10 }], skiff, { [`${skiff}/hours`]: 9 }), "no")
})

void test("a predicate compares a measure too", (context) => {
  const when = { kind: "compare", op: "gte", left: { kind: "reference", key: built }, right: { kind: "instantLiteral", value: "2010-01-01T00:00:00Z" } }
  assert.equal(applies(context, when, skiff, { [built]: "2011-01-01" }), "yes")
  assert.equal(applies(context, when, skiff), "depends")
})

void test("a range must suit its measure and go the right way", (context) => {
  const rejects = (when: unknown, message: Readonly<RegExp>): void => {
    assert.throws(() => loadModel(repository(context, recall(when))), message)
  }
  rejects([{ of: `${skiff}/colour`, from: "2010" }], /unknown/)
  rejects([{ of: built, from: "soon" }], /when|date/)
  rejects([{ of: built, from: "2012", to: "2011" }], /ends before/)
  rejects([{ of: serial, from: "A1", to: "A100" }], /length/)
  rejects([{ of: serial, from: "ABCDEFGHJKL" }], /when|serial/)
  rejects([{ of: built }], /when/)
})

void test("a record limited to a range is listed on its host, in words", (context) => {
  const model = loadModel(repository(context, recall([{ of: built, from: "2010-03", to: "2011-08" }])))
  const [row] = pageModel(model, skiff).tables[0]?.rows ?? []
  assert.equal(row?.applies, "depends")
  assert.deepEqual(row.fits, ["Build date 2010-03 to 2011-08"])
})

void test("an issue records what is noticed, why, the remedy, the risk, how bad, who says and on what evidence", (context) => {
  const detail = {
    category: "recall",
    symptoms: ["Stalls"],
    causes: ["Water gets in"],
    remedy: "Replace the pump",
    consequence: "Fire",
    severity: "Safety",
    evidence: "official",
    affected: { disputed: [{ value: 10, sources: [url] }, { value: 12, sources: ["https://example.com/b"] }] },
    date: "2023-01",
    authority: "organisations/road-agency",
    sources: [url],
    when: [skiff],
  }
  const files = {
    ...boats,
    "relations/issued-by.json": { type: "relation", label: "issued by", inverse: "issued", field: "authority", subject: "issue", object: "body", roles: { issue: { into: ["issue"] }, body: { into: ["organisation"] } } },
    "organisations/road-agency.json": { type: "organisation", name: "Road Agency" },
    "issues/a.json": { type: "issue", name: "A", ...detail },
  }
  const page = pageModel(loadModel(repository(context, files)), "issues/a")
  assert.deepEqual(page.facts.map(({ label }) => label), ["Category", "Symptoms", "Causes", "Remedy", "Consequence", "Severity", "Evidence", "Affected", "Date"])
  assert.deepEqual(page.links.map(({ heading }) => heading), ["Issued by"])
})

void test("a dimension value and a configuration say their sources", (context) => {
  const files = { ...boats, "items/acme/punt.json": item("boat", "Punt", { hull: { flat: { name: "Flat", sources: [url], notes: "Seen once" } }, configurations: { one: { of: ["items/acme/punt/hull/flat"], sources: [url] } } }) }
  const model = loadModel(repository(context, files))
  assert.deepEqual(pageModel(model, "items/acme/punt/hull/flat").sources, [{ url }])
  assert.deepEqual(pageModel(model, "items/acme/punt/configurations/one").sources, [{ url }])
})

void test("a research note keeps a gap, an unread source, an owner report or an empty search, listed on what it is about", (context) => {
  const note = (noteType: string, extra: object = {}): object => ({ type: "note", name: noteType, noteType, text: "What was looked for", when: [skiff], ...extra })
  const files = {
    ...boats,
    "notes/a.json": note("gap"),
    "notes/b.json": note("unread-source", { sources: [url] }),
    "notes/c.json": note("owner-report"),
    "notes/d.json": note("empty-search", { date: "2026-12-22" }),
    "notes/e.json": note("conflict", { values: { disputed: [{ value: "2009", sources: [url] }, { value: "2011", sources: ["https://example.com/b"] }] } }),
  }
  const model = loadModel(repository(context, files))
  const table = pageModel(model, skiff).tables.find(({ heading }) => heading === "Research notes")
  assert.deepEqual(table?.rows.map(({ says }) => says.Kind), ["Conflict", "Empty search", "Gap", "Owner report", "Unread source"])
  assert.equal(pageModel(model, "notes/e").facts.at(-1)?.disputed?.length, 2)
  assert.throws(() => loadModel(repository(context, { ...files, "notes/f.json": note("rumour") })), /noteType/)
})

const made: Files = {
  ...boats,
  "kinds/option.json": { type: "kind", name: "Option" },
  "organisations/acme.json": { type: "organisation", name: "Acme" },
  "relations/made-by.json": {
    type: "relation",
    label: "made by",
    inverse: "makes",
    field: "maker",
    subject: "thing",
    object: "maker",
    roles: { thing: { into: ["item", "issue"], per: { max: 1 } }, maker: { into: ["organisation"] } },
    distinct: [
      { fields: ["name", "aliases"], per: "kind", of: ["item"], apart: ["relations/recorded-on"] },
      { fields: ["code"], per: "kind", apart: ["relations/recorded-on", "relations/applies-to"] },
    ],
  },
  "relations/recorded-on.json": { type: "relation", label: "recorded on", inverse: "has option", field: "recordedFor", subject: "option", object: "host", conditional: true, roles: { option: { into: ["kinds/option"] }, host: { into: ["kinds/boat"] } } },
  "items/acme/punt.json": item("boat", "Punt"),
}
const option = (host: string, name = "Sunroof"): object => item("option", name, { code: "500", maker: "organisations/acme", recordedFor: [host] })

void test("one code or name means different things on different products", (context) => {
  const punt = "items/acme/punt"
  assert.doesNotThrow(() => loadModel(repository(context, { ...made, "items/acme/a.json": option(skiff), "items/acme/b.json": option(punt) })))
  assert.throws(() => loadModel(repository(context, { ...made, "items/acme/a.json": option(skiff), "items/acme/b.json": option(skiff, "Roof") })), /same code/)
  const campaign = (code: string, host: string): object => ({ type: "issue", name: "Seat bracket", code, maker: "organisations/acme", when: [host] })
  assert.doesNotThrow(() => loadModel(repository(context, { ...made, "issues/a.json": campaign("R1", skiff), "issues/b.json": campaign("R2", skiff), "issues/c.json": campaign("R1", punt) })))
  assert.throws(() => loadModel(repository(context, { ...made, "issues/a.json": campaign("R1", skiff), "issues/b.json": campaign("R1", skiff) })), /same code/)
})

void test("variants may share a name when something else tells them apart, and are titled apart", (context) => {
  const files = { ...boats, "items/acme/punt.json": item("boat", "Punt", { era: { a: { name: "200", from: 2002 }, b: { name: "200", from: 2006 } } }) }
  const model = loadModel(repository(context, files))
  assert.equal(pageModel(model, "items/acme/punt/era/a").title, "Punt: 200 (from 2002)")
})

void test("an option a when requires is recorded for that product", (context) => {
  const files = { ...made, "items/acme/a.json": option(skiff) }
  const issue = (when: unknown): Files => ({ ...files, "issues/i.json": { type: "issue", name: "I", when } })
  assert.doesNotThrow(() => loadModel(repository(context, issue([skiff, "items/acme/a"]))))
  assert.throws(() => loadModel(repository(context, issue(["items/acme/punt", "items/acme/a"]))), /items\/acme\/a is not recorded on items\/acme\/punt/)
  const without = { kind: "and", left: has("items/acme/punt"), right: { kind: "not", operand: has("items/acme/a") } }
  assert.doesNotThrow(() => loadModel(repository(context, issue(without))))
  assert.throws(() => loadModel(repository(context, issue({ kind: "and", left: has("items/acme/punt"), right: has("items/acme/a") }))), /not recorded/)
})
