import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Data } from "./data.ts"
import type { Host } from "./schema.ts"

export interface Link {
  text: string
  link: string
}

export interface FitmentRow {
  id: string
  host: string
  hostLink: string
  part: string
  result: string
  evidence: string
  date: string
}

export interface HostPage {
  name: string
  kind: string
  aliases: string
  guides: Link[]
  fitments: FitmentRow[]
  documents: { title: string; publisher: string; source: string }[]
}

export function hostName({ make, model }: Host): string {
  return `${make} ${model}`
}

/** Links to every markdown page in `<root>/<directory>` except its README, titled by its first `# ` heading. */
function pagesIn(root: string, directory: string): Link[] {
  const path = join(root, directory)
  if (!existsSync(path)) return []

  return readdirSync(path)
    .filter((file) => file.endsWith(".md") && file !== "README.md" && !file.startsWith("["))
    .sort()
    .map((file) => {
      const heading = /^# (.+)$/m.exec(readFileSync(join(path, file), "utf8"))?.[1]
      if (heading === undefined) throw new Error(`${directory}/${file}: needs a "# " heading`)

      return { text: heading, link: `/${directory}/${file.slice(0, -".md".length)}` }
    })
}

export function fitmentRows({ hosts, parts, fitments }: Data): FitmentRow[] {
  return [...fitments].map(([id, fitment]) => {
    const host = hosts.get(fitment.host)
    const part = parts.get(fitment.part)
    if (host === undefined || part === undefined) throw new Error(`${id}: unknown host or part`)
    const variant = fitment.variant === undefined ? "" : ` ${fitment.variant}`

    return {
      id,
      host: `${hostName(host)}${variant} (${String(fitment.year)})`,
      hostLink: `/hosts/${fitment.host}`,
      part: part.name,
      result: fitment.result,
      evidence: fitment.evidence,
      date: fitment.date,
    }
  })
}

/** One page model per host record, keyed by slug. */
export function hostPages(root: string, data: Data): Map<string, HostPage> {
  const rows = fitmentRows(data)

  return new Map(
    [...data.hosts].map(([slug, host]) => [
      slug,
      {
        name: hostName(host),
        kind: host.kind,
        aliases: host.aliases.join(", "),
        guides: pagesIn(root, `hosts/${slug}`),
        fitments: rows.filter((row) => row.hostLink === `/hosts/${slug}`),
        documents: [...data.documents.values()]
          .filter((document) => document.hosts.includes(slug))
          .map(({ title, publisher, source }) => ({ title, publisher, source })),
      },
    ]),
  )
}

export function sidebar(root: string, hosts: Data["hosts"]): { text: string; items: (Link & { items?: Link[] })[] }[] {
  return [
    {
      text: "Hosts",
      items: [...hosts].map(([slug, host]) => ({
        text: hostName(host),
        link: `/hosts/${slug}`,
        items: pagesIn(root, `hosts/${slug}`),
      })),
    },
    ...["Systems", "Hardware", "Software"].map((text) => ({ text, items: pagesIn(root, text.toLowerCase()) })),
  ].filter((group) => group.items.length > 0)
}
