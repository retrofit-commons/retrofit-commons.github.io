import { execFileSync } from "node:child_process"
import { existsSync, lstatSync, readFileSync } from "node:fs"
import { jsonSchemas } from "./json-schema.ts"
import { loadModel } from "./model.ts"
import { privacyProblems } from "./privacy.ts"

// Validates every record, and that every schema can be published, before the privacy scan.
jsonSchemas(loadModel(process.cwd()))

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\0")
  .filter((path) => path !== "" && path !== "pnpm-lock.yaml" && existsSync(path) && lstatSync(path).isFile())

const problems = files.flatMap((path) => {
  const content = readFileSync(path, "utf8")

  // Binary files hold a NUL byte; their bytes would only produce false matches.
  return privacyProblems(path, content.includes("\0") ? "" : content)
})

if (problems.length > 0) {
  console.error(problems.join("\n"))
  process.exitCode = 1
}
