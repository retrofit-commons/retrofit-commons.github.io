import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type TestContext, test } from "node:test"
import { loadData } from "./data.ts"

const document = {
  title: "Example guide",
  kind: "fitting-guide",
  publisher: "Example",
  vehicles: [{ make: "Example", chassis: "X1" }],
  source: "https://example.com/guide",
}

function repository(context: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), "retrofit-"))
  context.after(() => rmSync(root, { recursive: true }))
  for (const directory of ["data/parts", "data/fitments", "data/documents"]) {
    mkdirSync(join(root, directory), { recursive: true })
  }
  return root
}

test("loads a document record", (context) => {
  const root = repository(context)
  writeFileSync(join(root, "data/documents/guide.json"), JSON.stringify(document))
  assert.equal(loadData(root).documents.get("guide")?.title, "Example guide")
})

test("rejects a document record that names a file", (context) => {
  const root = repository(context)
  writeFileSync(join(root, "data/documents/guide.json"), JSON.stringify({ ...document, file: "guide.pdf" }))
  assert.throws(() => loadData(root), /guide\.json/)
})
