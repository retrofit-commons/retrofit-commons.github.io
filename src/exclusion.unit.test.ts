import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { pageModel } from "./derive.ts"
import { loadModel, type Model } from "./model.ts"
import { boats, claim, type Files, has, item, relation, repository } from "./test-support.ts"
import { applicability } from "./when.ts"

const skiff = "items/acme/skiff"
const gear = (name: string): string => `items/acme/${name}`
const [manual, auto] = [gear("manual"), gear("auto")]
const [stick, paddle, dock, horn, bin, clutch, big] = [gear("stick"), gear("paddle"), gear("dock"), gear("horn"), gear("bin"), gear("clutch"), gear("big")]
const variant = (name: string): string => `${skiff}/trim/${name}`

const needs = (from: string, to: string, extra: object = {}): object => claim("needs", { dependent: from, needed: to }, extra)
const clash = (first: string, second: string): object => claim("clash", { first, second })
const only = (thing: string, when: readonly string[]): object => claim("only", { thing, host: skiff }, { when })
const goes = (part: string, { replaces, ...extra }: Readonly<{ replaces?: string; when?: readonly string[]; occupies?: readonly string[]; result?: string }> = {}): object => claim("goes", replaces === undefined ? { part, host: skiff } : { part, host: skiff, replaces }, { result: "works", ...extra })

const any = { into: ["item", "dimension"] }
const base: Files = {
  ...boats,
  "kinds/boat.json": {
    type: "kind",
    name: "Boat",
    host: true,
    positions: { motor: { name: "Motor", holds: 1 }, gearbox: { name: "Gearbox", holds: 1 }, dash: { name: "Dash", holds: 2 }, locker: { name: "Locker", holds: 1 } },
    dimensions: { hull: { name: "Hull" }, era: { name: "Era", fields: { from: { type: "year", required: true } } }, trim: { name: "Trim" } },
    configuration: { fields: { from: { type: "year" } } },
  },
  "kinds/gear.json": { type: "kind", name: "Gearbox", occupies: ["gearbox"] },
  "relations/needs.json": relation({ effect: { type: "requires" }, acyclic: true, subject: "dependent", object: "needed", roles: { dependent: any, needed: any } }),
  "relations/clash.json": relation({ effect: { type: "excludes" }, symmetric: true, subject: "first", object: "second", roles: { first: any, second: any } }),
  "relations/only.json": relation({ effect: { type: "only" }, scope: "host", subject: "thing", object: "host", roles: { thing: { into: ["item"] }, host: { into: ["kinds/boat"] } } }),
  "relations/goes.json": relation({
    effect: { type: "places", replaces: "replaces", where: { result: ["works"] } },
    scope: "host",
    subject: "part",
    object: "host",
    attributes: { result: { type: "choice", choices: ["works", "fails"], required: true } },
    roles: { part: { into: ["item"] }, host: { into: ["kinds/boat"] }, replaces: { into: ["item"], count: { min: 0 } } },
  }),
  [`${skiff}/index.json`]: item("boat", "Skiff", {
    hull: { short: { name: "Short" }, long: { name: "Long" } },
    trim: { sport: { name: "Sport" }, plain: { name: "Plain" } },
    configurations: {
      "sport-manual": { of: [variant("sport"), manual] },
      "sport-auto": { of: [variant("sport"), auto] },
      "plain-auto": { of: [variant("plain"), auto] },
    },
  }),
  [`${manual}.json`]: item("gear", "Manual"),
  [`${auto}.json`]: item("gear", "Auto"),
  ...Object.fromEntries(["stick", "paddle", "horn", "bin", "clutch"].map((name) => [`${gear(name)}.json`, item("extra", name)])),
  [`${dock}.json`]: item("extra", "dock", { occupies: ["dash", "locker"] }),
  [`${big}.json`]: item("extra", "big", { occupies: ["locker"] }),
}

const load = (context: TestContext, files: Files = {}): Model => loadModel(repository(context, { ...base, ...files }))
const on = (model: Model, thing: string, at: string): string => applicability(model, [thing], at)
const ruled = (model: Model, id: string): string[] => pageModel(model, id).ruledOut.flatMap(({ things }) => things.map(({ link }) => link.slice(1)))
const why = (model: Model, id: string, thing: string): string =>
  pageModel(model, id)
    .ruledOut.filter(({ things }) => things.some(({ link }) => link === `/${thing}`))
    .map(({ own, why: parts }) => (own ? "it" : "") + parts.map((part) => (typeof part === "string" ? part : part.text)).join(""))
    .join("; ")

void test("a full position rules out every other thing that takes it", (context) => {
  const model = load(context)
  assert.equal(on(model, auto, `${skiff}/configurations/sport-manual`), "no")
  assert.ok(ruled(model, manual).includes(auto))
  assert.match(why(model, manual, auto), /Gearbox/)
})

void test("things of one kind that take no position do not exclude each other", (context) => {
  const model = load(context)
  assert.equal(applicability(model, [stick, paddle], skiff), "depends")
  assert.ok(!ruled(model, stick).includes(paddle))
})

void test("a position holds as many as declared, and a thing may take several", (context) => {
  const model = load(context, { [`${horn}.json`]: item("extra", "horn", { occupies: ["dash"] }), [`${bin}.json`]: item("extra", "bin", { occupies: ["dash"] }) })
  assert.ok(!ruled(model, horn).includes(bin))
  assert.ok(ruled(model, dock).includes(big))
  assert.match(why(model, dock, big), /Locker/)
})

void test("a claim says where a part goes on a host, over what the item says", (context) => {
  const model = load(context, { "claims/a.json": goes(horn, { occupies: ["locker"] }) })
  assert.ok(ruled(model, big).includes(horn))
  assert.throws(() => load(context, { "claims/a.json": goes(horn, { occupies: ["nowhere"] }) }), /nowhere/)
  assert.throws(() => load(context, { [`${horn}.json`]: item("extra", "horn", { occupies: ["nowhere"] }) }), /nowhere/)
})

void test("a part and the factory item it replaces exclude each other", (context) => {
  const model = load(context, { "claims/a.json": goes(horn, { replaces: bin }) })
  assert.ok(ruled(model, horn).includes(bin))
  assert.match(why(model, bin, horn), /replaces/)
})

void test("what requires an excluded thing is excluded too, through any number of steps", (context) => {
  const model = load(context, { "claims/a.json": needs(stick, manual), "claims/b.json": needs(paddle, stick), "claims/c.json": clash(manual, horn) })
  assert.equal(on(model, paddle, `${skiff}/configurations/sport-auto`), "no")
  assert.equal(on(model, stick, variant("plain")), "no")
  assert.ok(ruled(model, auto).includes(paddle))
  assert.ok(ruled(model, horn).includes(paddle))
  assert.match(why(model, auto, paddle), /it requires[^]*stick requires[^]*Manual[^]*Gearbox/i)
})

void test("a manual-only feature is ruled out on an automatic, and depends where either gearbox was sold", (context) => {
  const model = load(context, { "claims/a.json": only(clutch, [manual]) })
  assert.equal(on(model, clutch, `${skiff}/configurations/sport-auto`), "no")
  // Where it can be had is where a claim that it fits applies, as sure as the gearbox is.
  const fitted = load(context, { "claims/a.json": only(clutch, [manual]), "claims/b.json": goes(clutch) })
  const fits = (at: string): string | undefined => pageModel(fitted, at).tables.flatMap(({ rows }) => rows).find(({ record }) => record.link === "/claims/b")?.applies
  assert.equal(fits(`${skiff}/configurations/sport-manual`), "yes")
  assert.equal(fits(variant("sport")), "depends")
  assert.equal(fits(skiff), "depends")
  assert.equal(fits(`${skiff}/configurations/sport-auto`), undefined)
  assert.equal(on(model, clutch, variant("sport")), "depends")
  assert.equal(on(model, clutch, variant("plain")), "no")
  assert.ok(ruled(model, variant("plain")).includes(clutch))
  assert.ok(!ruled(model, variant("sport")).includes(clutch))
  assert.match(why(model, `${skiff}/configurations/sport-auto`, clutch), /only[^]*Manual[^]*Gearbox/i)
  assert.ok(ruled(model, auto).includes(clutch))
  assert.ok(ruled(model, clutch).includes(auto))
})

void test("an 'only' limit on a dimension value is carried to what requires the thing", (context) => {
  const model = load(context, { "claims/a.json": only(stick, [variant("sport")]), "claims/b.json": needs(paddle, stick) })
  assert.equal(on(model, paddle, variant("plain")), "no")
  assert.equal(on(model, paddle, skiff), "depends")
})

void test("requiring two things that exclude each other is rejected", (context) => {
  assert.throws(() => load(context, { "claims/a.json": needs(stick, manual), "claims/b.json": needs(stick, auto) }), /stick[^]*Gearbox/i)
  assert.throws(() => load(context, { "claims/a.json": needs(stick, horn), "claims/b.json": clash(stick, horn) }), /stick/)
  assert.throws(() => load(context, { "claims/a.json": only(clutch, [manual]), "claims/b.json": needs(clutch, auto) }), /clutch/)
})

void test("a configuration that overfills a position or lists what it rules out is rejected", (context) => {
  const listing = (of: readonly string[]): Files => ({ [`${skiff}/index.json`]: item("boat", "Skiff", { configurationsPartial: true, configurations: { odd: { of } } }) })
  assert.throws(() => load(context, listing([manual, auto])), /Gearbox/)
  assert.throws(() => load(context, { ...listing([auto, clutch]), "claims/a.json": only(clutch, [manual]) }), /clutch/)
  assert.throws(() => load(context, { ...listing([auto, stick]), "claims/a.json": needs(stick, manual) }), /Gearbox/)
})

void test("a claim that can never hold is rejected", (context) => {
  assert.throws(() => load(context, { "claims/a.json": only(clutch, [manual]), "claims/b.json": goes(clutch, { when: [auto] }) }), /never/)
  assert.doesNotThrow(() => load(context, { "claims/a.json": only(clutch, [manual]), "claims/b.json": goes(clutch, { when: [auto], result: "fails" }) }))
  assert.throws(() => load(context, { "claims/a.json": clash(stick, horn), "issues/a.json": { type: "issue", name: "A", when: { kind: "and", left: has(stick), right: has(horn) } } }), /never/)
})

void test("a limit needs to say what it is limited to", (context) => {
  assert.throws(() => load(context, { "claims/a.json": claim("only", { thing: clutch, host: skiff }) }), /when/)
})

void test("things ruled out for reasons that differ only in their own names are told together", (context) => {
  const model = load(context, { "claims/a.json": needs(stick, manual), "claims/b.json": needs(paddle, manual) })
  const together = pageModel(model, auto).ruledOut.find(({ things }) => things.some(({ link }) => link === `/${stick}`))
  assert.equal(together?.own, true)
  assert.ok(together.things.some(({ link }) => link === `/${paddle}`))
})
