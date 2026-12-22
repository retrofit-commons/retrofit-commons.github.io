import assert from "node:assert/strict"
import { test } from "node:test"
import { age } from "./release.ts"

const now = new Date("2026-06-15T12:00:00Z")

void test("uses the largest whole unit", () => {
  assert.equal(age(new Date("2026-06-15T11:59:30Z"), now), "just now")
  assert.equal(age(new Date("2026-06-15T11:00:00Z"), now), "1 hour ago")
  assert.equal(age(new Date("2026-06-12T12:00:00Z"), now), "3 days ago")
  assert.equal(age(new Date("2024-06-01T12:00:00Z"), now), "2 years ago")
})
