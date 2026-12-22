import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { Ajv, type AnySchemaObject, type ValidateFunction } from "ajv"
import { Ajv2020 } from "ajv/dist/2020.js"
import formats from "ajv-formats"
import { z } from "zod"
import { siteUrl } from "./social.ts"

/** A tracked JSON file: where it is and what it holds. */
export interface JsonFile {
  path: string
  content: string
}

const root = join(import.meta.dirname, "..")
const withSchema = z.looseObject({ $schema: z.string() })
const schemaObject = z.looseObject({ $id: z.string().optional() })
const store = "https://json.schemastore.org/"

const read = (path: string): AnySchemaObject => schemaObject.parse(JSON.parse(readFileSync(path, "utf8")))

/** The copies of the upstream schemas that tool configs name, by the address a file names them with. */
function upstreamSchemas(): Map<string, AnySchemaObject> {
  const names = ["ava", "eslintrc", "jscpd", "madge", "nodemon", "package", "partial-eslint-plugins", "prettierrc", "quikrun", "semantic-release", "stylelintrc", "tsconfig", "web-manifest", "web-manifest-app-info", "web-manifest-combined", "web-manifest-share-target"]
  const found = new Map(names.map((name) => [`${store}${name}.json`, read(join(root, "schemas", "upstream", `${name}.json`))]))
  found.set("https://turborepo.dev/schema.json", read(createRequire(import.meta.url).resolve("turbo/schema.json")))

  return found
}

/** The emitted schemas, by the address a record file names them with. */
export function publishedSchemas(emitted: ReadonlyMap<string, object>): Map<string, AnySchemaObject> {
  return new Map([...emitted].map(([file, schema]) => [`${siteUrl}/schema/${file}`, schemaObject.parse(schema)]))
}

/** Finds the validator for an address: a published schema, an upstream one, or the draft a vendored schema file is itself written in. */
function validators(published: ReadonlyMap<string, AnySchemaObject>): (address: string) => ValidateFunction | undefined {
  // Optimising the generated code costs far more than it saves on the one run each schema gets.
  const options = { strict: false, allErrors: false, code: { optimize: false } }
  const current = new Ajv2020(options)
  const draft7 = new Ajv(options)
  formats(current)
  formats(draft7)
  // A format turbo's schema uses that is not one of JSON Schema's.
  draft7.addFormat("uint64", { type: "number", validate: (value: number) => Number.isSafeInteger(value) && value >= 0 })
  for (const [address, schema] of published) current.addSchema(schema, schema.$id === address ? undefined : address)
  // The store's schemas refer to each other by both of its host names and by bare file name.
  for (const [address, schema] of upstreamSchemas()) {
    const { $id: id, ...body } = schema
    draft7.addSchema(body, address)
    if (typeof id === "string" && id !== address && id !== "") draft7.addSchema(body, id)
  }

  return (address) => {
    if (published.has(address)) return current.getSchema(address)

    return draft7.getSchema(address)
  }
}

function problemIn({ path, content }: Readonly<JsonFile>, validator: (address: string) => ValidateFunction | undefined): string[] {
  const value: unknown = JSON.parse(content)
  const named = withSchema.safeParse(value)
  if (!named.success) return [`${path}: has no "$schema"`]
  const validate = validator(named.data.$schema)
  if (validate === undefined) return [`${path}: unknown "$schema" ${named.data.$schema}`]
  if (validate(value)) return []

  return (validate.errors ?? []).map(({ instancePath, message }) => `${path}: ${instancePath || "/"} ${message ?? "is invalid"}`)
}

/**
 * One description per JSON file that names no schema, names one that is neither published by this site nor a known upstream one, or does not validate against it.
 * Reads the upstream schemas from disk, so it needs no network.
 */
export function schemaProblems(files: readonly Readonly<JsonFile>[], published: ReadonlyMap<string, AnySchemaObject>): string[] {
  const validator = validators(published)

  return files.flatMap((file) => problemIn(file, validator))
}
