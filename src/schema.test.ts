import assert from "node:assert/strict"
import { test } from "node:test"
import { fitmentSchema } from "./schema.ts"

const fitment = {
  part: "example-part",
  host: { kind: "car", make: "Example", model: "X1", year: 2004, options: [] },
  result: "works",
  evidence: "fitted",
  date: "2026-01-31",
  sources: [],
}

test("accepts a fitted report without a source", () => {
  assert.equal(fitmentSchema.safeParse(fitment).success, true)
})

test("requires a source for second-hand evidence", () => {
  for (const evidence of ["documented", "vendor-claim"]) {
    assert.equal(fitmentSchema.safeParse({ ...fitment, evidence }).success, false)
  }
})

test("rejects unknown fields", () => {
  assert.equal(fitmentSchema.safeParse({ ...fitment, registration: "x" }).success, false)
})
