import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { type Document, documentSchema, type Fitment, fitmentSchema, type Host, hostSchema, nameKey, type Part, partSchema } from "./schema.ts"

const directories: ReadonlySet<string> = new Set(["hosts", "parts", "fitments", "documents"])

// The Finder writes this into any folder it opens. Git ignores it, so it never reaches the repository.
const finderFile = ".DS_Store"

function loadDirectory<T>(directory: string, schema: z.ZodType<T>): Map<string, T> {
  const records = new Map<string, T>()
  for (const file of readdirSync(directory).sort()) {
    if (file === ".gitkeep" || file === finderFile) continue
    const path = join(directory, file)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.json$/.test(file)) throw new Error(`${path}: name records <slug>.json`)
    const json: unknown = JSON.parse(readFileSync(path, "utf8"))
    const parsed = schema.safeParse(json)
    if (!parsed.success) throw new Error(`${path}:\n${z.prettifyError(parsed.error)}`)
    records.set(file.slice(0, -".json".length), parsed.data)
  }

  return records
}

/** Anything else under `data/`, such as a misspelt folder, would be skipped and so never checked. */
function rejectUnexpectedEntries(directory: string): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === finderFile || (entry.isDirectory() && directories.has(entry.name))) continue
    throw new Error(`data/${entry.name}: unexpected; records go in data/{${[...directories].join(",")}}/`)
  }
}

/** Something that no two records of a type may share. `label` names it in the error. */
interface Identity {
  label: string
  value: readonly unknown[]
}

/** Throws when two records, or two names within one record, have the same identity. */
function rejectDuplicates<T>(directory: string, records: ReadonlyMap<string, T>, identities: (record: T) => Identity[]): void {
  const owners = new Map<string, string>()
  for (const [id, record] of records) {
    for (const { label, value } of identities(record)) {
      const key = JSON.stringify([label, ...value])
      const owner = owners.get(key)
      const path = `data/${directory}/${id}.json`
      if (owner === id) throw new Error(`${path}: repeats a ${label}`)
      if (owner !== undefined) throw new Error(`${path}: same ${label} as data/${directory}/${owner}.json`)
      owners.set(key, id)
    }
  }
}

/** A host's model and each alias, each written with the make, so that "X1" and "Example X1" are one name. */
function hostIdentities({ make, model, aliases }: Host): Identity[] {
  const makeKey = nameKey(make)

  return [model, ...aliases].map((name) => {
    const key = nameKey(name)

    return { label: "host name", value: [key.startsWith(makeKey) ? key : `${makeKey}${key}`] }
  })
}

function partIdentities({ manufacturer, name, partNumbers = [] }: Part): Identity[] {
  const maker = nameKey(manufacturer)

  return [
    { label: "manufacturer and name", value: [maker, nameKey(name)] },
    ...partNumbers.map((number) => ({ label: "manufacturer and part number", value: [maker, nameKey(number)] })),
  ]
}

// Two people may report the same outcome on the same day, so only a report that matches in every field is a copy.
function fitmentIdentities({ part, host, variant, year, options, result, evidence, date, notes, sources }: Fitment): Identity[] {
  const unordered = (entries: readonly string[]): string[] => [...entries].sort()

  return [{ label: "report", value: [part, host, nameKey(variant ?? ""), year, unordered(options.map((option) => nameKey(option))), result, evidence, date, notes, unordered(sources)] }]
}

// One address may hold several documents and several publishers use generic titles, so neither alone identifies a document.
function documentIdentities({ publisher, reference, title, source }: Document): Identity[] {
  return [
    { label: "title and source", value: [nameKey(title), source] },
    ...(reference === undefined ? [] : [{ label: "publisher and reference", value: [nameKey(publisher), nameKey(reference)] }]),
  ]
}

export interface Data {
  hosts: Map<string, Host>
  parts: Map<string, Part>
  fitments: Map<string, Fitment>
  documents: Map<string, Document>
}

/**
 * Reads and validates every record under `<root>/data`, keyed by slug.
 * Throws on anything under `data/` that is not a record folder or a record, a badly named file, invalid JSON, a schema violation, duplicate records, a record naming a part or host that does not exist, a part with neither a source nor a fitted report, or a folder under `<root>/hosts` with no host record of the same slug.
 */
export function loadData(root: string): Data {
  rejectUnexpectedEntries(join(root, "data"))
  const hosts = loadDirectory(join(root, "data", "hosts"), hostSchema)
  const parts = loadDirectory(join(root, "data", "parts"), partSchema)
  const fitments = loadDirectory(join(root, "data", "fitments"), fitmentSchema)
  const documents = loadDirectory(join(root, "data", "documents"), documentSchema)
  for (const [id, fitment] of fitments) {
    if (!parts.has(fitment.part)) throw new Error(`data/fitments/${id}.json: unknown part ${fitment.part}`)
    if (!hosts.has(fitment.host)) throw new Error(`data/fitments/${id}.json: unknown host ${fitment.host}`)
  }
  for (const [id, part] of parts) {
    const fitted = (): boolean => [...fitments.values()].some((fitment) => fitment.part === id && fitment.evidence === "fitted")
    if (part.sources.length === 0 && !fitted()) throw new Error(`data/parts/${id}.json: a part needs a source, or a fitment with "fitted" evidence`)
  }
  for (const [id, document] of documents) {
    for (const host of document.hosts) {
      if (!hosts.has(host)) throw new Error(`data/documents/${id}.json: unknown host ${host}`)
    }
  }
  for (const entry of readdirSync(join(root, "hosts"), { withFileTypes: true })) {
    if (entry.isDirectory() && !hosts.has(entry.name)) throw new Error(`hosts/${entry.name}/: no data/hosts/${entry.name}.json`)
  }

  rejectDuplicates("hosts", hosts, hostIdentities)
  rejectDuplicates("parts", parts, partIdentities)
  rejectDuplicates("fitments", fitments, fitmentIdentities)
  rejectDuplicates("documents", documents, documentIdentities)

  return { hosts, parts, fitments, documents }
}
