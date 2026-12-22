import assert from "node:assert/strict"
import { test } from "node:test"
import { privacyProblems } from "./privacy.ts"

// Built from pieces so that this file passes its own check.
const vinLike = ["WDB211", "00000", "A000000"].join("").slice(0, 17)
const plates = [["AB12", "CDE"].join(" "), ["AB12", "CDE"].join("")]

test("flags a VIN and a registration", () => {
  assert.equal(privacyProblems("a.md", `car ${vinLike}`).length, 1)
  for (const plate of plates) assert.equal(privacyProblems("a.md", `car ${plate}`).length, 1)
})

test("accepts a PDF only under public/files", () => {
  assert.equal(privacyProblems("scans/report.PDF", "").length, 1)
  assert.deepEqual(privacyProblems("public/files/guide.pdf", ""), [])
})

test("accepts model names and part numbers", () => {
  const content = "E320 CDI, E55 AMG, SL55 AMG, W211, A2118200000, 65 12 9 123 456"
  assert.deepEqual(privacyProblems("a.md", content), [])
})
