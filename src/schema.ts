import { z } from "zod"

const text = z.string().trim().min(1)
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

export const partSchema = z.strictObject({
  $schema: z.url().optional(),
  name: text,
  category: z.enum(["head-unit", "interface", "cable", "fascia", "amplifier", "speaker", "module", "other"]),
  manufacturer: text,
  partNumbers: z.array(text).min(1),
  notes: text.optional(),
  sources: z.array(z.url()),
})

export const hostSchema = z.strictObject({
  kind: text,
  make: text,
  model: text,
  variant: text.optional(),
  year: z.int().min(1900).max(2100),
  options: z.array(text),
})

export const fitmentSchema = z
  .strictObject({
    $schema: z.url().optional(),
    part: slug,
    host: hostSchema,
    result: z.enum(["works", "partial", "fails"]),
    evidence: z.enum(["fitted", "documented", "vendor-claim"]),
    date: z.iso.date(),
    notes: text.optional(),
    sources: z.array(z.url()),
  })
  .refine((fitment) => fitment.evidence === "fitted" || fitment.sources.length > 0, {
    path: ["sources"],
    message: "documented and vendor-claim fitments need a source",
  })

export const documentSchema = z.strictObject({
  $schema: z.url().optional(),
  title: text,
  kind: z.enum(["manual", "wiring-diagram", "fitting-guide", "other"]),
  publisher: text,
  reference: text.optional(),
  hosts: z.array(z.strictObject({ make: text, model: text })).min(1),
  source: z.url(),
})

export type Document = z.infer<typeof documentSchema>
export type Host = z.infer<typeof hostSchema>
export type Part = z.infer<typeof partSchema>
export type Fitment = z.infer<typeof fitmentSchema>
