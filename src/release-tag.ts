import { execFileSync } from "node:child_process"
import type { Release } from "./release.ts"

/** The newest release tag reachable from the commit being built, or null before the first release. */
export function latestRelease(root: string): Release | null {
  const format = "%(refname:short) %(creatordate:iso-strict)"
  const line = execFileSync("git", ["for-each-ref", "--merged=HEAD", "--sort=-v:refname", "--count=1", `--format=${format}`, "refs/tags/v*"], { cwd: root, encoding: "utf8" }).trim()
  const [tag, date] = line.split(" ")

  return tag === undefined || date === undefined ? null : { tag, date }
}
