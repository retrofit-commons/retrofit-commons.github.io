import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { type Document, documentSchema, type Fitment, fitmentSchema, type Host, hostSchema, type Part, partSchema } from "./schema.ts"

function loadDirectory<T>(directory: string, schema: z.ZodType<T>): Map<string, T> {
  const records = new Map<string, T>()
  for (const file of readdirSync(directory).sort()) {
    if (file === ".gitkeep") continue
    const path = join(directory, file)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.json$/.test(file)) throw new Error(`${path}: name records <slug>.json`)
    const json: unknown = JSON.parse(readFileSync(path, "utf8"))
    const parsed = schema.safeParse(json)
    if (!parsed.success) throw new Error(`${path}:\n${z.prettifyError(parsed.error)}`)
    records.set(file.slice(0, -".json".length), parsed.data)
  }

  return records
}

export interface Data {
  hosts: Map<string, Host>
  parts: Map<string, Part>
  fitments: Map<string, Fitment>
  documents: Map<string, Document>
}

/**
 * Reads and validates every record under `<root>/data`, keyed by slug.
 * Throws on a badly named file, invalid JSON, a schema violation, a record naming a part or host that does not exist, or a folder under `<root>/hosts` with no host record of the same slug.
 */
export function loadData(root: string): Data {
  const hosts = loadDirectory(join(root, "data", "hosts"), hostSchema)
  const parts = loadDirectory(join(root, "data", "parts"), partSchema)
  const fitments = loadDirectory(join(root, "data", "fitments"), fitmentSchema)
  const documents = loadDirectory(join(root, "data", "documents"), documentSchema)
  for (const [id, fitment] of fitments) {
    if (!parts.has(fitment.part)) throw new Error(`data/fitments/${id}.json: unknown part ${fitment.part}`)
    if (!hosts.has(fitment.host)) throw new Error(`data/fitments/${id}.json: unknown host ${fitment.host}`)
  }
  for (const [id, document] of documents) {
    for (const host of document.hosts) {
      if (!hosts.has(host)) throw new Error(`data/documents/${id}.json: unknown host ${host}`)
    }
  }
  for (const entry of readdirSync(join(root, "hosts"), { withFileTypes: true })) {
    if (entry.isDirectory() && !hosts.has(entry.name)) throw new Error(`hosts/${entry.name}/: no data/hosts/${entry.name}.json`)
  }

  return { hosts, parts, fitments, documents }
}
