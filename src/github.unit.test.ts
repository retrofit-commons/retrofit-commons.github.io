import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { test } from "node:test"
import { type Form, additionUrl, issueUrl } from "./github.ts"
import { pageModel } from "./derive.ts"
import { loadModel } from "./model.ts"
import { listingTable, rowRecord } from "./table.ts"
import { item, repository } from "./test-support.ts"

/** What the address keeps of a value, and a length past it. */
const kept = 600
const tooLong = kept * 2

const root = fileURLToPath(new URL("..", import.meta.url))

void test("every record and value names files that exist", () => {
  const model = loadModel(root)
  for (const id of model.nodes.keys()) {
    const files = model.files(id)
    assert.ok(files.length > 0, id)
    for (const file of files) assert.ok(existsSync(join(root, file)), `${id}: ${file}`)
  }
})

void test("a record's files leave out the records filed within it, with the file that names it first", (context) => {
  const model = loadModel(
    repository(context, {
      "kinds/boat.json": { type: "kind", name: "Boat", fields: { length: { type: "integer" } } },
      "items/skiff/index.json": item("boat", "Skiff"),
      "items/skiff/length.json": "4",
      "items/skiff/oar.json": item("boat", "Oar"),
    }),
  )
  assert.deepEqual(model.files("items/skiff"), ["data/items/skiff/index.json", "data/items/skiff/length.json"])
  assert.deepEqual(model.files("items/skiff/oar"), ["data/items/skiff/oar.json"])
})

void test("a fact is put right in the file that says it", (context) => {
  const model = loadModel(
    repository(context, {
      "kinds/boat.json": { type: "kind", name: "Boat", fields: { length: { type: "integer" } } },
      "items/skiff/index.json": item("boat", "Skiff"),
      "items/skiff/length.json": "4",
    }),
  )
  assert.deepEqual(pageModel(model, "items/skiff").facts.map(({ label, files }) => [label, files]), [["Length", ["data/items/skiff/length.json"]]])
})

void test("a row carries its files only where they are not the one named after it", () => {
  const row = { record: { text: "Skiff", link: "/items/skiff" }, type: "Boat", group: "", involves: [], fits: [], says: {} }
  const table = listingTable([{ ...row, files: ["data/items/skiff.json"] }, { ...row, files: ["data/items/skiff/index.json"] }])
  assert.deepEqual(table.files, [null, ["data/items/skiff/index.json"]])
  assert.deepEqual(rowRecord(table, 0), { name: "Skiff", path: "/items/skiff", files: ["data/items/skiff.json"] })
})

void test("a list of one type of thing has no column saying so", () => {
  const row = { record: { text: "Skiff", link: "/items/skiff" }, type: "Boat", group: "", involves: [], fits: [], says: {}, files: [] }
  const columns = (types: readonly string[]): string[] => listingTable(types.map((type) => ({ ...row, type }))).columns.map(({ id }) => id)
  assert.deepEqual(columns(["Boat", "Boat"]), ["record"])
  assert.deepEqual(columns(["Boat", "Motor"]), ["record", "type"])
})

void test("every field an issue link fills in is one its form has", () => {
  const used: Readonly<Record<Form, readonly string[]>> = { "correct-or-add": ["record", "file", "current"], "add-a-part": ["category", "manufacturer", "notes"], "report-a-fitment": ["host", "part", "notes"] }
  for (const [form, fields] of Object.entries(used)) {
    const source = readFileSync(join(root, ".github/ISSUE_TEMPLATE", `${form}.yml`), "utf8")
    for (const field of fields) assert.match(source, new RegExp(`^ {4}id: ${field}$`, "m"), `${form}: ${field}`)
  }
})

void test("what is filled in survives being put in an address, and is cut where it is too long", () => {
  const value = `A & B # "c" é\n${"x".repeat(tooLong)}`
  const url = new URL(issueUrl("correct-or-add", value, { current: value }))
  assert.equal(url.searchParams.get("title"), value)
  assert.equal(url.searchParams.get("current"), `${value.slice(0, kept)}...`)
  assert.equal(new URL(additionUrl("Skiff", "/items/skiff", ["data/a.json", "data/b.json"])).searchParams.get("file"), "data/a.json\ndata/b.json")
})
