import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { tables } from "./derive.ts"
import type { Phrase } from "./fits.ts"
import { loadModel, type Model } from "./model.ts"
import { boats, claim, item, relation, repository } from "./test-support.ts"
import { askedOn, groupsOf, narrow, pastedOptions, pick, query, savedAddress } from "./unit.ts"

const skiff = "items/acme/skiff"
const radio = "items/acme/radio"
const aerial = "items/acme/options/500"
const horn = "items/acme/options/6nh"

const files = {
  ...boats,
  "items/acme/m1.json": item("motor", "M1", { code: "M1" }),
  "items/acme/m2.json": item("motor", "M2", { code: "M2" }),
  "kinds/option.json": { type: "kind", name: "Factory option", codeWord: "option" },
  "relations/fits.json": relation({ effect: { type: "places" }, label: "fits", inverse: "takes", scope: "host", subject: "part", object: "host", roles: { part: { into: ["item"] }, host: { into: ["item"] } } }),
  "relations/requires.json": relation({ effect: { type: "requires" }, label: "requires", inverse: "required by", subject: "dependent", object: "needed", roles: { dependent: { into: ["item"] }, needed: { into: ["item"] } } }),
  "relations/recorded-on.json": relation({ field: "recordedFor", subject: "option", object: "host", roles: { option: { into: ["kinds/option"] }, host: { into: ["item"] } } }),
  "relations/excludes.json": relation({ effect: { type: "excludes" }, subject: "first", object: "second", roles: { first: { into: ["item"] }, second: { into: ["item"] } } }),
  "items/acme/options/500.json": item("option", "Aerial", { code: "500", recordedFor: skiff }),
  "items/acme/options/6nh.json": item("option", "Horn", { code: "6NH", recordedFor: skiff }),
  "claims/a.json": claim("fits", { part: radio, host: skiff }),
  "claims/b.json": claim("requires", { dependent: radio, needed: aerial }),
  "claims/c.json": claim("excludes", { first: aerial, second: horn }),
}

const load = (context: TestContext): Model => loadModel(repository(context, files))
const words = (parts: Phrase): string => parts.map((part) => (typeof part === "string" ? part : part.text)).join("")
const fits = (model: Model, id: string): string[] => tables(model, id).flatMap(({ rows }) => rows.filter((row) => row.record.link === "/claims/a").map((row) => words(row.fits)))

void test("a host offers a choice of each dimension, of what fills each position and of its options", (context) => {
  const groups = groupsOf(load(context), skiff)
  assert.deepEqual(groups.map(({ key }) => key), ["hull", "era", "motor", "options"])
  assert.deepEqual(groups.map(({ choices }) => choices.map(({ value }) => value)), [["long", "short"], ["new", "old"], ["m1", "m2"], ["6nh", "500"]])
})

void test("choices are written in one fixed order, and read back from an address", (context) => {
  const groups = groupsOf(load(context), skiff)
  const chosen = pick(groups, new URLSearchParams("options=6nh,500,999&motor=m1&hull=short&vin=ABC123&motor=nothing"))
  assert.deepEqual(chosen, [`${skiff}/hull/short`, "items/acme/m1", horn, aerial])
  assert.equal(query(groups, chosen), "hull=short&motor=m1&options=6nh,500")
})

void test("a chosen option settles what needed it", (context) => {
  const model = load(context)
  assert.deepEqual(fits(model, skiff), ["Needs option 500"])
  const unit = narrow(model, skiff, [aerial])
  assert.deepEqual(fits(unit.model, unit.at), ["Yes"])
})

void test("what every matching configuration shares is inferred, and a single match is named", (context) => {
  const unit = narrow(load(context), skiff, [`${skiff}/hull/short`])
  assert.deepEqual(unit.inferred, [`${skiff}/era/old`, "items/acme/m1"])
  assert.equal(unit.configuration, `${skiff}/configurations/short-old`)
})

void test("a combination that is only unrecorded is not a clash", (context) => {
  const unit = narrow(load(context), skiff, [`${skiff}/hull/short`, "items/acme/m2"])
  assert.equal(unit.clash, undefined)
  assert.equal(unit.configuration, undefined)
})

void test("a clash names two of the choices and why", (context) => {
  const unit = narrow(load(context), skiff, [`${skiff}/hull/short`, aerial, horn])
  assert.deepEqual([unit.clash?.first, unit.clash?.second], [aerial, horn])
  assert.match(words(unit.clash?.why ?? []), /incompatible/)
})

void test("pasted codes keep only the host's own, and nothing else of the text", (context) => {
  const groups = groupsOf(load(context), skiff)
  assert.deepEqual(pastedOptions(groups, "Serial ABC123\nCodes: 6NH, 500 / 807 500X"), [horn, aerial])
})

void test("a choice that clashes with what the page is of is reported, and only the choice can be dropped", (context) => {
  const model = loadModel(repository(context, { ...files, "claims/d.json": claim("excludes", { first: aerial, second: "items/acme/m1" }) }))
  const { clash } = narrow(model, `${skiff}/configurations/short-old`, [aerial])
  assert.deepEqual([clash?.first, clash?.second, clash?.droppable], ["items/acme/m1", aerial, [aerial]])
})

void test("two things a unit is said to have come with, in one full position, are neither a yes", (context) => {
  const came = relation({ effect: { type: "places" }, reportsFitted: true, label: "came with", inverse: "came with", scope: "host", subject: "part", object: "host", roles: { part: { into: ["item"] }, host: { into: ["item"] } } })
  const extra = { "kinds/boat.json": { type: "kind", name: "Boat", host: true, positions: { motor: { name: "Motor", holds: 1 }, dash: { name: "Dash", holds: 1 } }, dimensions: { hull: { name: "Hull" }, era: { name: "Era", fields: { from: { type: "year", required: true } } } }, configuration: { fields: { from: { type: "year" } } } }, "relations/came.json": came, "items/acme/one.json": item("extra", "One", { occupies: ["dash"] }), "items/acme/two.json": item("extra", "Two", { occupies: ["dash"] }), "claims/e.json": claim("came", { part: "items/acme/one", host: skiff }) }
  const fitsOf = (model: Model, id: string): string[] => tables(model, id).flatMap(({ rows }) => rows.filter((row) => ["/claims/e", "/claims/f"].includes(row.record.link)).map((row) => words(row.fits)))
  assert.deepEqual(fitsOf(loadModel(repository(context, { ...files, ...extra })), `${skiff}/configurations/short-old`), ["Yes"])
  const both = loadModel(repository(context, { ...files, ...extra, "claims/f.json": claim("came", { part: "items/acme/two", host: skiff }) }))
  assert.deepEqual(fitsOf(both, `${skiff}/configurations/short-old`), ["Dash not established", "Dash not established"])
  assert.deepEqual(fitsOf(both, skiff), ["Dash not established", "Dash not established"])
})

void test("a chosen part that has a code still narrows the configurations", (context) => {
  const model = load(context)
  assert.equal(narrow(model, skiff, ["items/acme/m2"]).configuration, `${skiff}/configurations/long-new`)
  assert.equal(narrow(model, skiff, [`${skiff}/hull/short`, "items/acme/m2"]).unrecorded, true)
})

void test("a saved unit keeps the page it was saved from and the choices made there", (context) => {
  const groups = groupsOf(load(context), skiff)
  const address = savedAddress(`${skiff}/configurations/short-old`, groups, [aerial])
  assert.equal(address, `/${skiff}/configurations/short-old?options=500`)
  assert.deepEqual(pick(groups, new URL(address, "https://example.com").searchParams), [aerial])
  assert.equal(savedAddress(skiff, groups, []), `/${skiff}`)
})

void test("a value's page asks only what the configurations with that value leave open", (context) => {
  const model = load(context)
  const groups = groupsOf(model, skiff)
  assert.deepEqual(askedOn(model, `${skiff}/hull/short`, groups).map(({ key }) => key), ["options"])
  assert.deepEqual(askedOn(model, skiff, groups).map(({ key }) => key), ["hull", "era", "motor", "options"])
})
