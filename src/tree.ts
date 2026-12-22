import { readdirSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"

// The Finder writes ".DS_Store" into any folder it opens, and ".gitkeep" holds an empty folder.
const ignored = new Set([".DS_Store", ".gitkeep"])
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** The whole of `data/` read as one value, with where each part of it came from. */
export interface Tree {
  value: unknown
  /** The files that define each path, keyed by the path joined with "/". */
  files: Map<string, string[]>
  /** The "$schema" of each file that has one, with the path the file defines. */
  schemaLines: { file: string; path: string; schema: unknown }[]
  /** The markdown file behind each path that was read from one. */
  documents: Map<string, string>
}

interface Folder {
  kind: "object"
  children: Map<string, Branch>
  files: string[]
}

type Branch = Folder | { kind: "leaf"; value: unknown; files: string[] }

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parse(file: string, source: string): unknown {
  try {
    const value: unknown = JSON.parse(source)

    return value
  } catch (error) {
    throw new Error(`${file}: ${error instanceof Error ? error.message : "not JSON"}`, { cause: error })
  }
}

/** A markdown file is a resource: its front matter is its fields, and its first heading its name. */
function guide(file: string, source: string): Record<string, unknown> {
  const frontMatter = /^---json\n([\s\S]*?)\n---\n/.exec(source)?.[1]
  const fields = frontMatter === undefined ? {} : parse(file, frontMatter)
  if (!isObject(fields)) throw new Error(`${file}: front matter is not an object`)
  const name = /^# (.+)$/m.exec(source)?.[1]
  if (name === undefined) throw new Error(`${file}: needs a "# " heading`)

  return { ...fields, type: "resource", name, resourceType: "guide" }
}

const folder = (): Folder => ({ kind: "object", children: new Map(), files: [] })

function twice(path: readonly string[], first: Readonly<Branch>, file: string): Error {
  return new Error(`${path.join("/")} is defined in both ${first.files[0] ?? ""} and ${file}`)
}

/** Adds what one file says at `path` to the tree. Only objects may be said in parts. */
function place(root: Folder, path: readonly string[], value: unknown, file: string): void {
  let parent = root
  for (const [index, segment] of path.entries()) {
    const last = index === path.length - 1
    let next = parent.children.get(segment)
    if (next === undefined) {
      if (last && !isObject(value)) {
        parent.children.set(segment, { kind: "leaf", value, files: [file] })

        return
      }
      next = folder()
      parent.children.set(segment, next)
    }
    if (next.kind !== "object") throw twice(path.slice(0, index + 1), next, file)
    if (last && !isObject(value)) throw twice(path, next, file)
    if (!next.files.includes(file)) next.files.push(file)
    parent = next
  }
  if (!isObject(value)) {
    if (path.length === 0) throw new Error(`${file}: must hold an object`)

    return
  }
  for (const [key, entry] of Object.entries(value)) place(root, [...path, key], entry, file)
}

/**
 * Reads every `.json` and `.md` file under `directory` into one value, in which a folder, a file and a key inside a file mean the same thing and `index.json` is its folder.
 * Throws on a name that is not a slug, any other kind of file, bad JSON, or a value that two files define: only objects may be split between files.
 */
export function readTree(directory: string): Tree {
  const root = folder()
  const schemaLines: Tree["schemaLines"] = []
  const documents = new Map<string, string>()

  const read = (full: string, file: string, path: readonly string[], name: string): void => {
    const [, stem, extension] = /^(.+)\.(json|md)$/.exec(name) ?? []
    if (stem === undefined) throw new Error(`${file}: unexpected; records are .json or .md files`)
    if (!slugPattern.test(stem)) throw new Error(`${file}: name files and folders with slugs`)
    const at = stem === "index" ? path : [...path, stem]
    const source = readFileSync(full, "utf8")
    if (extension === "md") {
      documents.set(at.join("/"), file)
      place(root, at, guide(file, source), file)

      return
    }
    let value = parse(file, source)
    if (isObject(value) && "$schema" in value) {
      const { $schema: schema, ...rest } = value
      schemaLines.push({ file, path: at.join("/"), schema })
      value = rest
    }
    place(root, at, value, file)
  }

  const walk = (current: string, path: readonly string[]): void => {
    const entries = readdirSync(current, { withFileTypes: true }).sort((first, second) => first.name.localeCompare(second.name, "en-GB"))
    for (const entry of entries) {
      if (ignored.has(entry.name)) continue
      const full = join(current, entry.name)
      const file = [basename(directory), ...path, entry.name].join("/")
      if (!entry.isDirectory()) read(full, file, path, entry.name)
      else if (slugPattern.test(entry.name)) walk(full, [...path, entry.name])
      else throw new Error(`${file}: name files and folders with slugs`)
    }
  }
  walk(directory, [])

  const files = new Map<string, string[]>()
  const plain = (branch: Readonly<Branch>, path: string): unknown => {
    files.set(path, branch.files)
    if (branch.kind === "leaf") return branch.value

    return Object.fromEntries([...branch.children].map(([key, child]) => [key, plain(child, path === "" ? key : `${path}/${key}`)]))
  }

  return { value: plain(root, ""), files, schemaLines, documents }
}
