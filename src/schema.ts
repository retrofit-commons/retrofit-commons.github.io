import { z } from "zod"
import { siteUrl } from "./social.ts"

const text = z.string().trim().min(1)
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

// Only web addresses: the site renders a source as a link, so a "javascript:" URL would run in the reader's browser.
const webUrl = z.url({ protocol: /^https?$/ })

/** Reduces a name to the form compared for duplicates: case, spacing, hyphens and compatibility characters make no difference. */
export function nameKey(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/[\s\p{Pd}]+/gu, "")
}

/** A list in which no two entries have the same key. The published JSON Schema can only say that no two are identical. */
function distinct<S extends z.ZodArray<z.ZodType<string>>>(list: S, key: (entry: string) => string = (entry) => entry): S {
  return list.refine((entries) => new Set(entries.map((entry) => key(entry))).size === entries.length, { error: "repeats an entry" }).meta({ uniqueItems: true })
}

/** A record's optional "$schema", which may name only the schema for its own type. */
function schemaLine(type: string): z.ZodOptional<z.ZodLiteral<string>> {
  return z.literal(`${siteUrl}/schema/${type}.schema.json`).optional()
}

const earliestYear = 1900
const latestYear = 2100

export const partSchema = z.strictObject({
  $schema: schemaLine("part"),
  name: text,
  category: slug,
  manufacturer: text,
  partNumbers: distinct(z.array(text).min(1), nameKey).optional(),
  notes: text.optional(),
  sources: distinct(z.array(webUrl)),
})

export const hostSchema = z.strictObject({
  $schema: schemaLine("host"),
  kind: text,
  make: text,
  model: text,
  aliases: distinct(z.array(text), nameKey),
})

export const fitmentSchema = z
  .strictObject({
    $schema: schemaLine("fitment"),
    part: slug,
    host: slug,
    variant: text.optional(),
    year: z.int().min(earliestYear).max(latestYear),
    options: distinct(z.array(text), nameKey),
    result: z.enum(["works", "partial", "fails"]),
    evidence: z.enum(["fitted", "documented", "vendor-claim"]),
    date: z.iso.date(),
    notes: text.optional(),
    sources: distinct(z.array(webUrl)),
  })
  .refine((fitment) => fitment.evidence === "fitted" || fitment.sources.length > 0, {
    path: ["sources"],
    error: "documented and vendor-claim fitments need a source",
  })

export const documentSchema = z.strictObject({
  $schema: schemaLine("document"),
  title: text,
  kind: z.enum(["manual", "wiring-diagram", "fitting-guide", "other"]),
  publisher: text,
  reference: text.optional(),
  hosts: distinct(z.array(slug).min(1)),
  source: webUrl,
})

export type Document = z.infer<typeof documentSchema>
export type Host = z.infer<typeof hostSchema>
export type Part = z.infer<typeof partSchema>
export type Fitment = z.infer<typeof fitmentSchema>

/** Each record type's schema, under the name its published JSON Schema takes. */
export const schemas = { host: hostSchema, part: partSchema, fitment: fitmentSchema, document: documentSchema }
