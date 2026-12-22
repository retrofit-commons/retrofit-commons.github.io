import assert from "node:assert/strict"
import { test } from "node:test"
import { privacyProblems } from "./privacy.ts"

// Built from pieces so that this file passes its own check.
const vinLength = 17
const vinLike = ["WDB211", "00000", "A000000"].join("").slice(0, vinLength)
const plates = [["AB12", "CDE"].join(" "), ["AB12", "CDE"].join("")]

void test("flags a VIN and a registration", () => {
  assert.equal(privacyProblems("a.md", `car ${vinLike}`).length, 1)
  for (const plate of plates) assert.equal(privacyProblems("a.md", `car ${plate}`).length, 1)
})

void test("accepts a PDF only under public/files", () => {
  assert.equal(privacyProblems("scans/report.PDF", "").length, 1)
  assert.deepEqual(privacyProblems("public/files/guide.pdf", ""), [])
})

void test("accepts model names and part numbers", () => {
  const content = "E320 CDI, E55 AMG, SL55 AMG, W211, A2118200000, 65 12 9 123 456"
  assert.deepEqual(privacyProblems("a.md", content), [])
})

void test("flags an emoji, including a symbol that renders as one", () => {
  // Written as escapes so that this file passes its own check.
  for (const symbol of ["\u2195", "\u{1F600}"]) assert.equal(privacyProblems("a.md", `sort ${symbol}`).length, 1)
  assert.deepEqual(privacyProblems("a.md", "Mercedes \u00AE \u2191"), [])
})
