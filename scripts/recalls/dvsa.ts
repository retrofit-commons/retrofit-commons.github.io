/**
 * Records the recalls that the United Kingdom Driver and Vehicle Standards Agency lists for recorded cars, placed by the build window each states. A recall already recorded under its number is left as it is.
 * Run as `node scripts/recalls/dvsa.ts <RecallsFile.csv>`, with the file from a Wayback Machine snapshot of it, decompressed outside the repository.
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { rowsOf } from "./csv.ts"
import { families } from "./families.ts"

const folder = "data/items/mercedes-benz/recalls"
const file = "https://www.check-vehicle-recalls.service.gov.uk/documents/RecallsFile.csv"
const archive = `https://web.archive.org/web/20261206210025/${file}`

const [path] = process.argv.slice(2)
if (path === undefined) throw new Error("usage: node scripts/recalls/dvsa.ts <RecallsFile.csv>")

const [heading = [], ...rows] = rowsOf(readFileSync(path, "utf8"))
const column = (row: readonly string[], name: string): string => {
  const index = heading.indexOf(name)
  if (index === -1) throw new Error(`the file has no column ${name}`)

  return (row[index] ?? "").trim()
}

/** A day written day first, as a date written year first; undefined when none is given. */
const day = (written: string): string | undefined => {
  const [, date, month, year] = /^(\d\d)\/(\d\d)\/(\d{4})$/u.exec(written) ?? []

  return date === undefined ? undefined : `${String(year)}-${String(month)}-${date}`
}

const recorded = new Set(globSync("data/**/*.json").flatMap((each) => [...readFileSync(each, "utf8").matchAll(/"code": "(R\/\d{4}\/\d+)"/gu)].map(([, code = ""]) => code)))
const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
const yearOf = (date: string): number => Number(date.slice(0, "yyyy".length))
mkdirSync(folder, { recursive: true })
const left = { undated: 0, unplaced: 0 }
let written = 0

for (const row of rows) {
  if (!column(row, "Make").startsWith("MERCEDES")) continue
  const code = column(row, "Recalls Number")
  if (recorded.has(code)) continue
  const from = day(column(row, "Build Start"))
  const to = day(column(row, "Build End"))
  if (from === undefined || to === undefined) {
    left.undated += 1
    continue
  }

  const model = column(row, "Recalls Model Information")
  const cars = families.filter((family) => family.model.test(model)).flatMap((family) => family.cars.filter((each) => yearOf(from) <= each.to && yearOf(to) >= each.from)).map((each) => `items/mercedes-benz/${each.car}`)
  const [only, ...others] = [...new Set(cars)].toSorted()
  if (only === undefined) {
    left.unplaced += 1
    continue
  }

  const concern = column(row, "Concern").toLowerCase().replace(/\s+/gu, " ")
  const affected = Number(column(row, "Vehicle Numbers"))
  const reference = column(row, "Manufacturer Ref")
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
    ...Number.isInteger(affected) && affected > 0 ? { affected } : {},
    authority: "organisations/driver-and-vehicle-standards-agency",
    category: "recall",
    causes: [column(row, "Defect")],
    code,
    date: day(column(row, "Launch Date")),
    name: `${concern.charAt(0).toUpperCase()}${concern.slice(1)} (UK ${code})`,
    notes: `United Kingdom recall. DVSA names the model as "${model}" and states a build window, not a body code.${others.length === 0 ? "" : ` The window is ${from} to ${to}.`}${reference === "" ? "" : ` Manufacturer reference: ${reference}.`}`,
    remedy: column(row, "Remedy"),
    sources: [{ archive, retrieved, title: "DVSA vehicle recalls data (CSV)", url: file }],
    type: "issue",
    // A build window can bound one car only: ranges of two cars' measures would all have to hold.
    when: others.length === 0 ? [{ from, of: `${only}/built`, to }] : [only, ...others],
  }
  writeFileSync(`${folder}/${code.toLowerCase().replaceAll("/", "-")}.json`, `${JSON.stringify(record, undefined, 2)}\n`)
  recorded.add(code)
  written += 1
}

console.log(`${String(written)} recorded; left out: ${String(left.undated)} with no build window, ${String(left.unplaced)} for models with no record`)
