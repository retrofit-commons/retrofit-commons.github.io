import assert from "node:assert/strict"
import { test } from "node:test"
import { facetValues, hasValue } from "./filter.ts"

const rows = [{ makes: ["B", "A"] }, { makes: ["A"] }, { makes: [] }]

void test("offers each value once, in order", () => {
  assert.deepEqual(facetValues(rows, (row) => row.makes), ["A", "B"])
})

void test("finds a value among several, and only whole values", () => {
  assert.equal(hasValue(["B", "A"], "A"), true)
  assert.equal(hasValue("retailer", "retailer"), true)
  assert.equal(hasValue("retailer", "retail"), false)
})
