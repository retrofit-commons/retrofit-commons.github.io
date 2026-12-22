import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { jsonSchemas } from "./json-schema.ts"
import { loadModel } from "./model.ts"
import { publishedSchemas, schemaProblems } from "./schema-lines.ts"
import { type Files, repository } from "./test-support.ts"

const root = join(import.meta.dirname, "..")

/** The repository's own kinds and relationships, with nothing recorded. */
function declared(): Files {
  return Object.fromEntries(["kinds", "relations"].flatMap((folder) => readdirSync(join(root, "data", folder)).map((name) => [`${folder}/${name}`, readFileSync(join(root, "data", folder, name), "utf8")])))
}

/** Each JSON block of the authoring guide, under the file named on the line before it. */
function examples(): Files {
  const guide = readFileSync(join(root, "CONTRIBUTING.md"), "utf8")

  return Object.fromEntries([...guide.matchAll(/^`data\/(\S+\.json)`[^\n]*\n\n```json\n([\s\S]*?)\n```/gm)].map(([, path = "", block = ""]) => [path, block]))
}

void test("the files the authoring guide tells a loader to write are accepted as they stand", (context) => {
  const files = examples()
  const model = loadModel(repository(context, { ...declared(), ...files }))
  const kinds = new Set([...model.records.values()].map(({ kind, type }) => kind ?? type))
  for (const wanted of ["kinds/car", "kinds/engine", "kinds/transmission", "kinds/module", "kinds/bus", "kinds/type-code", "claim", "issue", "note"]) assert.ok(kinds.has(wanted), wanted)
})

void test("every example in the authoring guide names the schema it validates against", (context) => {
  const files = examples()
  const published = publishedSchemas(jsonSchemas(loadModel(repository(context, { ...declared(), ...files }))))
  assert.deepEqual(schemaProblems(Object.entries(files).map(([path, content]) => ({ path: `data/${path}`, content: String(content) })), published), [])
})
