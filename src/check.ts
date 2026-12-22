import { execFileSync } from "node:child_process"
import { lstatSync, readFileSync } from "node:fs"
import { loadData } from "./data.ts"
import { privacyProblems } from "./privacy.ts"

// Validates every record, document records included, before the privacy scan.
loadData(process.cwd())

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\0")
  .filter((path) => path !== "" && path !== "pnpm-lock.yaml" && lstatSync(path).isFile())

const problems = files.flatMap((path) => {
  const content = readFileSync(path, "utf8")

  // Binary files hold a NUL byte; their bytes would only produce false matches.
  return privacyProblems(path, content.includes("\0") ? "" : content)
})

if (problems.length > 0) {
  console.error(problems.join("\n"))
  process.exitCode = 1
}
