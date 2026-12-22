import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type TestContext, test } from "node:test"
import { loadData } from "./data.ts"
import { hostPages } from "./pages.ts"

const host = { kind: "car", make: "Example", model: "X1", aliases: [] }

const document = {
  title: "Example guide",
  kind: "fitting-guide",
  publisher: "Example",
  hosts: ["example-x1"],
  source: "https://example.com/guide",
}

function repository(context: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), "retrofit-"))
  context.after(() => { rmSync(root, { recursive: true }); })
  for (const directory of ["data/hosts", "data/parts", "data/fitments", "data/documents", "hosts"]) {
    mkdirSync(join(root, directory), { recursive: true })
  }
  writeFileSync(join(root, "data/hosts/example-x1.json"), JSON.stringify(host))

  return root
}

void test("loads a document record", (context) => {
  const root = repository(context)
  writeFileSync(join(root, "data/documents/guide.json"), JSON.stringify(document))
  assert.equal(loadData(root).documents.get("guide")?.title, "Example guide")
})

void test("rejects a document record that names a file", (context) => {
  const root = repository(context)
  writeFileSync(join(root, "data/documents/guide.json"), JSON.stringify({ ...document, file: "guide.pdf" }))
  assert.throws(() => loadData(root), /guide\.json/)
})

void test("rejects a document for an unknown host", (context) => {
  const root = repository(context)
  writeFileSync(join(root, "data/documents/guide.json"), JSON.stringify({ ...document, hosts: ["missing"] }))
  assert.throws(() => loadData(root), /unknown host missing/)
})

void test("rejects a guide folder with no host record", (context) => {
  const root = repository(context)
  mkdirSync(join(root, "hosts/missing"))
  assert.throws(() => loadData(root), /no data\/hosts\/missing\.json/)
})

void test("builds a page for each host, with its guides and documents", (context) => {
  const root = repository(context)
  mkdirSync(join(root, "hosts/example-x1"))
  writeFileSync(join(root, "hosts/example-x1/audio.md"), "# Audio\n")
  writeFileSync(join(root, "data/documents/guide.json"), JSON.stringify(document))
  const page = hostPages(root, loadData(root)).get("example-x1")
  assert.ok(page)
  assert.deepEqual(page.guides, [{ text: "Audio", link: "/hosts/example-x1/audio" }])
  assert.equal(page.documents[0]?.title, "Example guide")
})
