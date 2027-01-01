/** Placing a register's recall, which names model lines and sometimes a build window, on the recorded cars and commercial vehicles, and writing it. */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { families } from "./families.ts"

const folder = "data/items/mercedes-benz/recalls"
/** How long before a recall is published a vehicle it names may have been built, where the register states no build window. */
const yearsBefore = 6

/** The recorded vehicle whose series a three-digit code names, by the end of its file's name. */
const byCode = new Map(globSync("data/items/mercedes-benz/*.json").flatMap((file): [string, string][] => {
  const [, slug = "", code = ""] = /\/([^/]*-[a-z]?(\d{3}))\.json$/u.exec(file) ?? []

  return code === "" ? [] : [[code, `items/mercedes-benz/${slug}`]]
}))

/** A model as a register writes it, put as the family table reads it: "C-KLASSE", "B.CLASS" and "GLC 300 4MATIC" all begin with their line. */
export const lineOf = (model: string): string => {
  const upper = model.toUpperCase().replace(/^CLASES? ([A-Z]{1,3})\b/u, "$1 CLASS").replace(/^(?:MERCEDES(?:-BENZ)?[- ])?(?:MERCEDES-)?(?:MAYBACH |AMG )?/u, "").replace(/[-. ]?KLASSE/u, " CLASS").replace(/^([ABCEGRSTVX])[.-]CLASS/u, "$1 CLASS").replace(/^ML\b/u, "M CLASS").replace(/^GT\b/u, "AMG GT")
  const [, letter] = /^([ABCEGS]) ?\d{2,3}(?!\d)/u.exec(upper) ?? []

  return letter === undefined ? upper : `${letter} CLASS`
}

export interface Listed {
  /** The register's own reference, which names the file and, when it has one, the record's code. */
  reference: string
  code?: string
  models: readonly string[]
  /** The days the vehicles named were built between, when the register says. */
  built?: { from: string, to: string }
  published: string
  authority: string
  country: string
  /** The country's two-letter code, which begins the file's name. */
  prefix: string
  name: string
  cause?: string
  remedy?: string
  affected?: number
  notes: string
  source: { title: string, url: string }
}

const recorded = new Set(globSync("data/**/*.json").flatMap((each) => [...readFileSync(each, "utf8").matchAll(/"code": "([^"]+)"/gu)].map(([, code = ""]) => code)))
const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
const yearOf = (day: string): number => Number(day.slice(0, "yyyy".length))

/** The vehicles whose series code a model states: alone, or after the line the vehicle belongs to, so that an engine size such as the 220 of "GLC 220 d" is not taken for one. */
const coded = (model: string): string[] => {
  const [first = ""] = lineOf(model).split(" ")

  return (model.match(/(?<![\dA-Z])\d{3}(?!\d)/gu) ?? []).flatMap((code) => byCode.get(code) ?? []).filter((car) => /^\d{3}$/u.test(model) || car.startsWith(`items/mercedes-benz/${first.toLowerCase()}-`))
}

/** The vehicles a recall's models and years can be. */
export const carsOf = (models: readonly string[], from: number, to: number): string[] => [...new Set(models.flatMap((model) => {
  const stated = coded(model)
  if (stated.length > 0) return stated

  return families.filter((family) => family.model.test(lineOf(model))).flatMap((family) => family.cars.filter((each) => each.from <= to && each.to >= from).map((each) => `items/mercedes-benz/${each.car}`))
}))].toSorted()

/** Writes the recalls that can be placed and are not recorded, and says how many could not be. */
export const record = (register: string, listed: readonly Listed[]): void => {
  mkdirSync(folder, { recursive: true })
  let written = 0
  let unplaced = 0
  for (const recall of listed) {
    if (recall.code !== undefined && recorded.has(recall.code)) continue
    const { built } = recall
    const cars = carsOf(recall.models, built === undefined ? yearOf(recall.published) - yearsBefore : yearOf(built.from), yearOf(built?.to ?? recall.published))
    const [only, ...others] = cars
    if (only === undefined) {
      unplaced += 1
      continue
    }
    const window = built === undefined ? "" : ` The vehicles named were built from ${built.from} to ${built.to}.`
    const guessed = built === undefined && !recall.models.every((model) => coded(model).length > 0) ? ` The register states no build window, so this is placed on the vehicles of those lines in production in the ${String(yearsBefore)} years up to publication, and may not concern each of them.` : ""
    const json = {
      $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
      ...recall.affected !== undefined && recall.affected > 0 ? { affected: recall.affected } : {},
      authority: recall.authority,
      category: "recall",
      ...recall.cause === undefined || recall.cause === "" ? {} : { causes: [recall.cause] },
      ...recall.code === undefined ? {} : { code: recall.code },
      date: recall.published,
      name: `${recall.name} (${recall.country} ${recall.reference})`,
      notes: `${recall.notes} It names ${[...new Set(recall.models)].toSorted().join(", ")} and no body code.${others.length === 0 ? "" : window}${guessed}`,
      ...recall.remedy === undefined || recall.remedy === "" ? {} : { remedy: recall.remedy },
      sources: [{ retrieved, title: recall.source.title, url: recall.source.url }],
      type: "issue",
      // A build window can bound one vehicle only: ranges of two vehicles' measures would all have to hold.
      when: others.length === 0 && built !== undefined ? [{ from: built.from, of: `${only}/built`, to: built.to }] : cars,
    }
    // A chassis number a register masks still reads as a whole one to the privacy check, so only its published end is kept.
    writeFileSync(`${folder}/${recall.prefix}-${recall.reference.toLowerCase().replace(/[^a-z0-9]+/gu, "-")}.json`, `${JSON.stringify(json, undefined, 2)}\n`.replace(/x{5,}(?=\d)/giu, "..."))
    written += 1
  }
  console.log(`${register}: ${String(written)} recorded; ${String(unplaced)} for models or years with no record`)
}
