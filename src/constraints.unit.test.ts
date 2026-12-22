import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { loadModel } from "./model.ts"
import { binary, boats, claim, type Files, has, item, relation, repository } from "./test-support.ts"

const m1 = "items/acme/m1"
const m2 = "items/acme/m2"
const radio = "items/acme/radio"
const pump = "items/acme/pump"
const skiff = "items/acme/skiff"
const sources = ["https://example.com"]
const link = (from: string, to: string, extra: object = {}): object => claim("link", { from, to }, extra)
const declare = (definition: object): Files => ({ "relations/link.json": relation({ ...binary(["item", "dimension"], ["item", "dimension"]), ...definition }) })
const load = (context: TestContext, files: Files): unknown => loadModel(repository(context, { ...boats, ...files }))

/** Each constraint must pass on records that keep it and fail on those that break it. */
function constraint(context: TestContext, definition: object, { good, bad, message }: Readonly<{ good: Files; bad: Files; message: RegExp }>): void {
  assert.doesNotThrow(() => load(context, { ...declare(definition), ...good }))
  assert.throws(() => load(context, { ...declare(definition), ...bad }), message)
}

void test("source and target kinds", (context) => {
  constraint(context, binary(["kinds/motor"], ["kinds/extra"]), { good: { "claims/a.json": link(m1, radio) }, bad: { "claims/a.json": link(radio, m1) }, message: /claims\/a\.json[^]*from[^]*kinds\/motor/ })
})

void test("a dimension as target", (context) => {
  constraint(context, binary(["item"], ["kinds/boat/dimensions/hull"]), { good: { "claims/a.json": link(m1, `${skiff}/hull/long`) }, bad: { "claims/a.json": link(m1, `${skiff}/era/new`) }, message: /must be/ })
})

void test("roles, including more than two", (context) => {
  const three = { roles: { from: { into: ["item"] }, to: { into: ["item"] }, via: { into: ["item"] } } }
  constraint(context, three, { good: { "claims/a.json": claim("link", { from: m1, to: m2, via: radio }) }, bad: { "claims/a.json": link(m1, m2) }, message: /via needs/ })
  constraint(context, {}, { good: { "claims/a.json": link(m1, m2) }, bad: { "claims/a.json": claim("link", { from: m1, to: m2, other: radio }) }, message: /no role other/ })
})

void test("count of values in a role", (context) => {
  const roles = { from: { into: ["item"] }, to: { into: ["item"], count: { min: 2, max: 2 } } }
  constraint(context, { roles }, { good: { "claims/a.json": claim("link", { from: m1, to: [m2, radio] }) }, bad: { "claims/a.json": link(m1, m2) }, message: /to needs/ })
})

void test("cardinality per participant", (context) => {
  const most = { from: { into: ["item"], per: { max: 1 } }, to: { into: ["item"] } }
  constraint(context, { roles: most }, { good: { "claims/a.json": link(m1, radio), "claims/b.json": link(m2, radio) }, bad: { "claims/a.json": link(m1, radio), "claims/b.json": link(m1, pump) }, message: /at most 1/ })
  const least = { from: { into: ["kinds/motor"], per: { min: 1 } }, to: { into: ["item"] } }
  constraint(context, { roles: least }, { good: { "claims/a.json": link(m1, radio), "claims/b.json": link(m2, radio) }, bad: { "claims/a.json": link(m1, radio) }, message: /items\/acme\/m2[^]*at least 1/ })
})

void test("uniqueness", (context) => {
  constraint(context, { unique: [["to"]] }, { good: { "claims/a.json": link(m1, radio), "claims/b.json": link(m2, pump) }, bad: { "claims/a.json": link(m1, radio), "claims/b.json": link(m2, radio) }, message: /same to/ })
})

void test("no statement is made twice", (context) => {
  constraint(context, {}, { good: { "claims/a.json": link(m1, radio) }, bad: { "claims/a.json": link(m1, radio), "claims/b.json": link(m1, radio) }, message: /repeats/ })
})

void test("symmetry", (context) => {
  constraint(context, { symmetric: true }, { good: { "claims/a.json": link(m1, radio) }, bad: { "claims/a.json": link(m1, radio), "claims/b.json": link(radio, m1) }, message: /repeats/ })
})

void test("acyclicity", (context) => {
  constraint(context, { acyclic: true }, { good: { "claims/a.json": link(m1, m2), "claims/b.json": link(m2, radio) }, bad: { "claims/a.json": link(m1, m2), "claims/b.json": link(m2, m1) }, message: /cycle/ })
})

void test("transitivity: what already follows is not stated", (context) => {
  const chain = { "claims/a.json": link(m1, m2), "claims/b.json": link(m2, radio) }
  constraint(context, { transitive: true }, { good: chain, bad: { ...chain, "claims/c.json": link(m1, radio) }, message: /already follows/ })
})

void test("inheritance: a fact is stated at the most general thing", (context) => {
  constraint(context, { inherited: true }, { good: { "claims/a.json": link(radio, `${skiff}/hull/long`) }, bad: { "claims/a.json": link(radio, skiff), "claims/b.json": link(radio, `${skiff}/hull/long`) }, message: /already inherited/ })
  constraint(context, { inherited: true }, { good: { "claims/a.json": link(radio, skiff) }, bad: { "claims/a.json": link(radio, skiff), "claims/b.json": link(radio, skiff, { when: [`${skiff}/hull/long`] }) }, message: /already inherited/ })
})

void test("a list does not name a thing and its own dimension", (context) => {
  assert.throws(() => load(context, { "issues/a.json": { type: "issue", name: "A", when: [skiff, `${skiff}/hull/long`] } }), /already implies/)
})

void test("required and typed attributes", (context) => {
  const attributes = { result: { type: "choice", choices: ["yes", "no"], required: true } }
  const good = { "claims/a.json": link(m1, radio, { result: "yes" }) }
  constraint(context, { attributes }, { good: good, bad: { "claims/a.json": link(m1, radio) }, message: /result/ })
  constraint(context, { attributes }, { good: good, bad: { "claims/a.json": link(m1, radio, { result: "maybe" }) }, message: /result/ })
  constraint(context, { attributes }, { good: good, bad: { "claims/a.json": link(m1, radio, { result: "no", colour: "red" }) }, message: /colour/ })
})

void test("evidence, its sources and the tested unit", (context) => {
  const evidence = { required: true, allowed: ["fitted", "said"], sourced: ["said"], tested: ["fitted"] }
  const good = { "claims/a.json": link(m1, radio, { evidence: "said", sources }) }
  constraint(context, { evidence }, { good: good, bad: { "claims/a.json": link(m1, radio) }, message: /needs evidence/ })
  constraint(context, { evidence }, { good: good, bad: { "claims/a.json": link(m1, radio, { evidence: "guess" }) }, message: /evidence/ })
  constraint(context, { evidence }, { good: good, bad: { "claims/a.json": link(m1, radio, { evidence: "said" }) }, message: /needs a source/ })
  constraint(context, { evidence }, { good: good, bad: { "claims/a.json": link(m1, radio, { evidence: "fitted" }) }, message: /records what it was tried on/ })
})

void test("subjects of one object stay distinct", (context) => {
  const maker = {
    "relations/made-by.json": relation({ field: "maker", subject: "item", object: "maker", roles: { item: { into: ["item"], per: { max: 1 } }, maker: { into: ["organisation"] } }, distinct: [{ fields: ["name", "aliases"] }, { fields: ["code"], per: "kind" }] }),
    "organisations/acme.json": { type: "organisation", name: "Acme" },
  }
  const made = (name: string, extra: object = {}): object => item("motor", name, { maker: "organisations/acme", ...extra })
  const good = { ...maker, "items/acme/a.json": made("A", { code: "1" }), "items/acme/b.json": made("B", { code: "2" }) }
  assert.doesNotThrow(() => load(context, good))
  assert.throws(() => load(context, { ...good, "items/acme/b.json": made("B", { aliases: ["Acme A"] }) }), /same name or aliases/)
  assert.throws(() => load(context, { ...good, "items/acme/b.json": made("B", { code: "1" }) }), /same code/)
})

void test("a rule the declared fields cannot express, over other relationships", (context) => {
  // A link may be stated only between things something else already joins.
  const requires = { kind: "some", collection: { relation: "relations/join", where: { from: "from", to: "to" } }, item: { kind: "allOf", operands: [] } }
  const files = { "relations/join.json": relation(binary(["item"], ["item"])), "claims/j.json": claim("join", { from: m1, to: radio }) }
  constraint(context, { requires }, { good: { ...files, "claims/a.json": link(m1, radio) }, bad: { ...files, "claims/a.json": link(m2, radio) }, message: /rule of relations\/link is not met/ })
})

void test("a rule that cannot be decided is not met", (context) => {
  const requires = { kind: "textCompare", op: "equals", left: { kind: "reference", key: "nothing" }, right: { kind: "reference", key: "from" } }
  assert.throws(() => load(context, { ...declare({ requires }), "claims/a.json": link(m1, m2) }), /not met/)
})

void test("a field relationship is held to the same rules as a claim", (context) => {
  const files = { "relations/successor.json": relation({ field: "successor", ...binary(["kinds/motor"], ["kinds/motor"]), acyclic: true }) }
  assert.throws(() => load(context, { ...files, "items/acme/m1.json": item("motor", "M1", { successor: m2 }), "items/acme/m2.json": item("motor", "M2", { successor: m1 }) }), /cycle/)
  assert.throws(() => load(context, { ...files, "items/acme/radio.json": item("extra", "Radio", { successor: m1 }) }), /successor/)
})

void test("a definition that names no real role or kind is rejected", (context) => {
  assert.throws(() => load(context, declare({ unique: [["colour"]] })), /colour/)
  assert.throws(() => load(context, declare(binary(["kinds/nothing"], ["item"]))), /kinds\/nothing/)
  assert.throws(() => load(context, declare({ requires: { kind: "perhaps" } })), /requires/)
})

void test("uses predicates in a when, and checks what they name", (context) => {
  const issue = (when: object): Files => ({ "issues/a.json": { type: "issue", name: "A", when } })
  assert.doesNotThrow(() => load(context, issue({ kind: "and", left: has(radio), right: { kind: "not", operand: has(pump) } })))
  assert.throws(() => load(context, issue(has("items/acme/missing"))), /unknown reference/)
})

void test("a least number can be asked of some of the allowed kinds only", (context) => {
  const roles = { from: { into: ["item"], per: { min: 1, of: ["kinds/motor"] } }, to: { into: ["item"] } }
  // Radios and pumps may take the role, and need not.
  constraint(context, { roles }, { good: { "claims/a.json": link(m1, radio), "claims/b.json": link(m2, radio) }, bad: { "claims/a.json": link(m1, radio) }, message: /items\/acme\/m2[^]*at least 1/ })
})
