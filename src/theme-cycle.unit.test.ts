import assert from "node:assert/strict"
import { test } from "node:test"
import { nextScheme } from "./theme-cycle.ts"

void test("cycles through auto, light and dark", () => {
  assert.equal(nextScheme("auto"), "light")
  assert.equal(nextScheme("light"), "dark")
  assert.equal(nextScheme("dark"), "auto")
})
