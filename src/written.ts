import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Link } from "./derive.ts"

/** The sections made of hand-written pages. */
export const writtenSections = ["systems", "hardware", "software"] as const

function heading(path: string): string {
  const title = /^# (.+)$/m.exec(readFileSync(path, "utf8"))?.[1]
  if (title === undefined) throw new Error(`${path}: needs a "# " heading`)

  return title
}

/** Links to each page in `<root>/<directory>`: a markdown file other than the README, or a folder with its own README. Titles come from the first `# ` heading. */
export function pagesIn(root: string, directory: string): Link[] {
  const path = join(root, directory)
  if (!existsSync(path)) return []

  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.name !== "README.md")
    .sort((first, second) => first.name.localeCompare(second.name, "en-GB"))
    .flatMap((entry) => {
      if (entry.isDirectory()) {
        const readme = join(path, entry.name, "README.md")

        return existsSync(readme) ? [{ text: heading(readme), link: `/${directory}/${entry.name}/` }] : []
      }

      return entry.name.endsWith(".md") ? [{ text: heading(join(path, entry.name)), link: `/${directory}/${entry.name.slice(0, -".md".length)}` }] : []
    })
}
