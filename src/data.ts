import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { type Document, documentSchema, type Fitment, fitmentSchema, type Part, partSchema } from "./schema.ts"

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

/**
 * Reads and validates every record under `<root>/data`, keyed by slug.
 * Throws on a badly named file, invalid JSON, a schema violation or a fitment naming a part that does not exist.
 */
export function loadData(root: string): { parts: Map<string, Part>; fitments: Map<string, Fitment>; documents: Map<string, Document> } {
  const parts = loadDirectory(join(root, "data", "parts"), partSchema)
  const fitments = loadDirectory(join(root, "data", "fitments"), fitmentSchema)
  for (const [id, fitment] of fitments) {
    if (!parts.has(fitment.part)) throw new Error(`data/fitments/${id}.json: unknown part ${fitment.part}`)
  }
  const documents = loadDirectory(join(root, "data", "documents"), documentSchema)
  return { parts, fitments, documents }
}
