import assert from "node:assert/strict"
import { type TestContext, test } from "node:test"
import { loadModel, type Model } from "./model.ts"
import { boats, has, repository } from "./test-support.ts"
import type { When } from "./definitions.ts"
import { applicability, decider, notStated, worlds } from "./when.ts"

const skiff = "items/acme/skiff"
const short = `${skiff}/hull/short`
const long = `${skiff}/hull/long`
const m1 = "items/acme/m1"
const m2 = "items/acme/m2"
const radio = "items/acme/radio"

const model = (context: TestContext): Model => loadModel(repository(context, boats))
const leaf = (path: string): object => has(path)
const predicate = (node: object): When => node as When

void test("a list is any of within a dimension and all of across them", (context) => {
  const data = model(context)
  assert.equal(applicability(data, [short, long], short), "yes")
  assert.equal(applicability(data, [short], long), "no")
  // The long hull comes only with the new era and the second motor.
  assert.equal(applicability(data, [long, m1], long), "no")
  assert.equal(applicability(data, [long, m2], long), "yes")
})

void test("an included thing is inherited by what includes it", (context) => {
  const data = model(context)
  assert.equal(applicability(data, [m1], short), "yes")
  assert.equal(applicability(data, [m1], long), "no")
  assert.equal(applicability(data, [m1], skiff), "depends")
})

void test("unknown stays unknown", (context) => {
  const data = model(context)
  assert.equal(applicability(data, [skiff, radio], short), "depends")
  assert.equal(applicability(data, predicate({ kind: "not", operand: leaf(radio) }), short), "depends")
})

void test("a predicate can need both and rule out", (context) => {
  const data = model(context)
  assert.equal(applicability(data, predicate({ kind: "and", left: leaf(radio), right: leaf("items/acme/pump") }), short), "depends")
  const not = predicate({ kind: "not", operand: leaf(m1) })
  assert.equal(applicability(data, not, long), "yes")
  assert.equal(applicability(data, not, short), "no")
})

void test("says which dimensions a statement has not established", (context) => {
  const data = model(context)
  assert.deepEqual(notStated(data, [skiff], skiff), ["Hull", "Era"])
  assert.deepEqual(notStated(data, [long], skiff), ["Era"])
})

void test("one question of one world is worked out once", (context) => {
  const data = model(context)
  const decide = decider(data)
  const [world] = worlds(data, short)
  assert.ok(world)
  const when = [radio]
  assert.equal(decide(when, world, new Set()), decide(when, world, new Set()))
  // What is already being decided can change the answer, so it is part of the question.
  assert.notEqual(decide(when, world, new Set()), decide(when, world, new Set(["a claim"])))
})
