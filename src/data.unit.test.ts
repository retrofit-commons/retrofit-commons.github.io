import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type TestContext, test } from "node:test"
import { loadData } from "./data.ts"
import { hostPages } from "./pages.ts"

const host = { kind: "car", make: "Example", model: "X1", aliases: [] }

const part = { name: "Example amplifier", category: "amplifier", manufacturer: "Example", partNumbers: ["A 123-456"], sources: ["https://example.com/part"] }

const fitment = {
  part: "amplifier",
  host: "example-x1",
  year: 2004,
  options: ["612", "810"],
  result: "works",
  evidence: "fitted",
  date: "2026-01-31",
  sources: [],
}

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

function record(root: string, path: string, content: object): void {
  writeFileSync(join(root, "data", `${path}.json`), JSON.stringify(content))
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

for (const { path, directory } of [
  { path: "data/fitment", directory: true },
  { path: "data/example.json", directory: false },
  { path: "data/.gitkeep", directory: false },
]) {
  void test(`rejects the unexpected ${path}`, (context) => {
    const root = repository(context)
    if (directory) mkdirSync(join(root, path))
    else writeFileSync(join(root, path), "{}")
    assert.throws(() => loadData(root), new RegExp(`${path}: unexpected`))
  })
}

void test("ignores the Finder's untracked files", (context) => {
  const root = repository(context)
  writeFileSync(join(root, "data/.DS_Store"), "")
  writeFileSync(join(root, "data/hosts/.DS_Store"), "")
  assert.equal(loadData(root).hosts.size, 1)
})

void test("rejects a fitment for an unknown part", (context) => {
  const root = repository(context)
  record(root, "fitments/report", fitment)
  assert.throws(() => loadData(root), /report\.json: unknown part amplifier/)
})

void test("rejects a fitment for an unknown host", (context) => {
  const root = repository(context)
  record(root, "parts/amplifier", part)
  record(root, "fitments/report", { ...fitment, host: "missing" })
  assert.throws(() => loadData(root), /report\.json: unknown host missing/)
})

const unsourced = { ...part, sources: [] }

void test("rejects a part with no source and no report", (context) => {
  const root = repository(context)
  record(root, "parts/amplifier", unsourced)
  assert.throws(() => loadData(root), /amplifier\.json: .*source/)
})

void test("rejects a part with no source and only a second-hand report", (context) => {
  const root = repository(context)
  record(root, "parts/amplifier", unsourced)
  record(root, "fitments/report", { ...fitment, evidence: "documented", sources: ["https://example.com/manual"] })
  assert.throws(() => loadData(root), /amplifier\.json: .*source/)
})

void test("accepts a part with no source when someone fitted it", (context) => {
  const root = repository(context)
  record(root, "parts/amplifier", unsourced)
  record(root, "fitments/report", fitment)
  assert.equal(loadData(root).parts.size, 1)
})

const duplicates: readonly { name: string; records: Record<string, object> }[] = [
  { name: "two records for one make and model", records: { "hosts/again": { ...host, make: " example ", model: "x-1" } } },
  { name: "a model written with its make", records: { "hosts/again": { ...host, model: "Example X 1" } } },
  { name: "an alias that is another host's model", records: { "hosts/other": { ...host, model: "X2", aliases: ["x1"] } } },
  { name: "an alias that is another host's full name", records: { "hosts/other": { ...host, model: "X3", aliases: ["Example X1"] } } },
  { name: "an alias two hosts share", records: { "hosts/two": { ...host, model: "X2", aliases: ["Estate"] }, "hosts/three": { ...host, model: "X3", aliases: ["estate"] } } },
  { name: "an alias that repeats its own model", records: { "hosts/other": { ...host, model: "X2", aliases: ["Example X2"] } } },
  { name: "two parts with one manufacturer and name", records: { "parts/one": part, "parts/two": { ...part, name: "example  Amplifier", partNumbers: ["B1"] } } },
  { name: "two parts with one part number", records: { "parts/one": part, "parts/two": { ...part, name: "Other", partNumbers: ["a123456"] } } },
  { name: "one report twice", records: { "parts/amplifier": part, "fitments/one": fitment, "fitments/two": { ...fitment, options: ["810", "612"] } } },
  { name: "two documents with one publisher and reference", records: { "documents/one": { ...document, reference: "AB 1" }, "documents/two": { ...document, title: "Other", source: "https://example.com/other", reference: "ab1" } } },
  { name: "two documents with one title and source", records: { "documents/one": document, "documents/two": { ...document, title: "example  guide" } } },
]

for (const { name, records } of duplicates) {
  void test(`rejects ${name}`, (context) => {
    const root = repository(context)
    for (const [path, content] of Object.entries(records)) record(root, path, content)
    assert.throws(() => loadData(root), /same|repeats/)
  })
}

void test("accepts records that only resemble each other", (context) => {
  const root = repository(context)
  record(root, "hosts/other-x1", { ...host, make: "Other", aliases: ["Estate"] })
  record(root, "hosts/example-x2", { ...host, model: "X2", aliases: ["Estate"] })
  record(root, "parts/one", part)
  record(root, "parts/two", { ...part, manufacturer: "Other" })
  record(root, "fitments/one", { ...fitment, part: "one" })
  record(root, "fitments/two", { ...fitment, part: "one", date: "2026-02-01" })
  record(root, "documents/one", document)
  record(root, "documents/two", { ...document, title: "Another guide" })
  assert.deepEqual([...loadData(root).hosts.keys()], ["example-x1", "example-x2", "other-x1"])
})
