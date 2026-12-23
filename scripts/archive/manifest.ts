/** The crawl's record of every object it has found: what is still to fetch, what was fetched, and what is left out and why. */
import { z } from "zod"

const found = { url: z.url(), from: z.string() }

const entry = z.discriminatedUnion("status", [
  z.strictObject({ ...found, status: z.literal("pending") }),
  z.strictObject({ ...found, status: z.literal("fetched"), rows: z.number().optional() }),
  z.strictObject({ ...found, status: z.literal("excluded"), reason: z.enum(["media-not-imported", "site-help", "not-found", "personal-data"]), type: z.string().optional() }),
])
export type Entry = z.infer<typeof entry>

/** Pairs rather than an object, which would list its numeric keys by value and lose the order of discovery. */
export const readManifest = (json: string): Map<string, Entry> => new Map(z.array(z.tuple([z.string(), entry])).parse(JSON.parse(json)))
