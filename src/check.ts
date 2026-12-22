import { execFileSync } from "node:child_process"
import { existsSync, lstatSync, readFileSync } from "node:fs"
import { unfitted } from "./configurations.ts"
import { jsonSchemas } from "./json-schema.ts"
import { unlabelled } from "./label.ts"
import { loadModel } from "./model.ts"
import { privacyProblems } from "./privacy.ts"
import { manifest } from "./pwa.ts"
import { publishedSchemas, schemaProblems } from "./schema-lines.ts"

/* Validates every record, and that every schema can be published, before the file scans.
   Loading rejects a configuration that contradicts itself. */
const model = loadModel(process.cwd())
const published = publishedSchemas(jsonSchemas(model))
// Reported and not failed: a list of configurations may be partial.
for (const id of unlabelled(model)) console.log(`${id} lacks a field of its label, and is shown by its name`)
for (const { host, thing } of unfitted(model)) console.log(`${thing} fits no recorded configuration of ${host}`)

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\0")
  .filter((path) => path !== "" && path !== "pnpm-lock.yaml" && existsSync(path) && lstatSync(path).isFile())

const json = [
  ...files.filter((path) => path.endsWith(".json")).map((path) => ({ path, content: readFileSync(path, "utf8") })),
  // The build writes this one, so it is checked as the value it is written from.
  { path: "manifest.webmanifest", content: JSON.stringify(manifest) },
]

const problems = [...schemaProblems(json, published), ...files.flatMap((path) => {
  const content = readFileSync(path, "utf8")

  // Binary files hold a NUL byte; their bytes would only produce false matches.
  return privacyProblems(path, content.includes("\0") ? "" : content)
})]

if (problems.length > 0) {
  console.error(problems.join("\n"))
  process.exitCode = 1
}
