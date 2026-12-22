import { z } from "zod"

const text = z.string().trim().min(1)
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

const earliestYear = 1900
const latestYear = 2100

export const partSchema = z.strictObject({
  $schema: z.url().optional(),
  name: text,
  category: slug,
  manufacturer: text,
  partNumbers: z.array(text).min(1).optional(),
  notes: text.optional(),
  sources: z.array(z.url()),
})

export const hostSchema = z.strictObject({
  $schema: z.url().optional(),
  kind: text,
  make: text,
  model: text,
  aliases: z.array(text),
})

export const fitmentSchema = z
  .strictObject({
    $schema: z.url().optional(),
    part: slug,
    host: slug,
    variant: text.optional(),
    year: z.int().min(earliestYear).max(latestYear),
    options: z.array(text),
    result: z.enum(["works", "partial", "fails"]),
    evidence: z.enum(["fitted", "documented", "vendor-claim"]),
    date: z.iso.date(),
    notes: text.optional(),
    sources: z.array(z.url()),
  })
  .refine((fitment) => fitment.evidence === "fitted" || fitment.sources.length > 0, {
    path: ["sources"],
    error: "documented and vendor-claim fitments need a source",
  })

export const documentSchema = z.strictObject({
  $schema: z.url().optional(),
  title: text,
  kind: z.enum(["manual", "wiring-diagram", "fitting-guide", "other"]),
  publisher: text,
  reference: text.optional(),
  hosts: z.array(slug).min(1),
  source: z.url(),
})

export type Document = z.infer<typeof documentSchema>
export type Host = z.infer<typeof hostSchema>
export type Part = z.infer<typeof partSchema>
export type Fitment = z.infer<typeof fitmentSchema>
