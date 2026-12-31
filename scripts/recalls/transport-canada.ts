/**
 * Records the recalls that Transport Canada lists for recorded cars and commercial vehicles, placed by model line and model year. A recall already recorded under its number is left as it is.
 * Run as `node scripts/recalls/transport-canada.ts <vrdb_full_monthly.csv>`, with the file of https://opendatatc.tc.canada.ca/vrdb_full_monthly.csv kept outside the repository.
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { rowsOf } from "./csv.ts"
import { families } from "./families.ts"
import { carModels } from "./models.ts"

const folder = "data/items/mercedes-benz/recalls"
const file = "https://opendatatc.tc.canada.ca/vrdb_full_monthly.csv"

const [path] = process.argv.slice(2)
if (path === undefined) throw new Error("usage: node scripts/recalls/transport-canada.ts <vrdb_full_monthly.csv>")

const [heading = [], ...rows] = rowsOf(readFileSync(path, "utf8").replace(/^\uFEFF/u, ""))
const column = (row: readonly string[], name: string): string => {
  const index = heading.indexOf(name)
  if (index === -1) throw new Error(`the file has no column ${name}`)

  return (row[index] ?? "").trim()
}

/** The recorded vehicles a model of a year can be: by its family's name, or by the model numbers the United States table reads. */
const carsOf = (model: string, year: number): string[] => {
  const named = families.filter((family) => family.model.test(model)).flatMap((family) => family.cars.filter((each) => year >= each.from && year <= each.to).map((each) => `items/mercedes-benz/${each.car}`))
  if (named.length > 0) return named

  return carModels.filter((each) => each.model.test(model) && year >= each.from && (each.to === undefined || year <= each.to)).map((each) => each.car)
}

interface Recall { row: readonly string[], cars: Set<string>, models: Set<string>, years: Set<number> }
const found = new Map<string, Recall>()
let unplaced = 0

for (const row of rows) {
  if (!/^(?:MERCEDES|MAYBACH)/u.test(column(row, "MAKE_NAME_NM"))) continue
  const model = column(row, "MODEL_NAME_NM")
  const year = Number(column(row, "YEAR"))
  const cars = carsOf(model, year)
  if (cars.length === 0) {
    unplaced += 1
    continue
  }
  const code = column(row, "RECALL_NUMBER_NUM")
  const recall = found.get(code) ?? { row, cars: new Set<string>(), models: new Set<string>(), years: new Set<number>() }
  for (const car of cars) recall.cars.add(car)
  recall.models.add(model)
  recall.years.add(year)
  found.set(code, recall)
}

/** Whether a vehicle's kind measures a model year, which a commercial vehicle's does not. */
const dated = (car: string): boolean => readFileSync(`data/${car}.json`, "utf8").includes('"kind": "kinds/car"')

const recorded = new Set(globSync("data/**/*.json").flatMap((each) => [...readFileSync(each, "utf8").matchAll(/"code": "CA-(\d+)"/gu)].map(([, code = ""]) => code)))
const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
mkdirSync(folder, { recursive: true })
let written = 0

for (const [code, { row, cars, models, years }] of found) {
  if (recorded.has(code)) continue
  const [only, ...others] = [...cars].toSorted()
  if (only === undefined) throw new Error(`${code} is for no vehicle`)
  const sorted = [...years].toSorted((first, second) => first - second)
  const affected = Math.round(Number(column(row, "UNIT_AFFECTED_NBR")))
  const system = column(row, "SYSTEM_TYPE_ETXT").toLowerCase()
  const comment = column(row, "COMMENT_ETXT")
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
    ...affected > 0 ? { affected } : {},
    authority: "organisations/transport-canada",
    category: "recall",
    ...comment === "" ? {} : { causes: [comment] },
    code: `CA-${code}`,
    date: column(row, "RECALL_DATE_DTE"),
    name: `${system === "" ? "Recall" : `${system.charAt(0).toUpperCase()}${system.slice(1)}`} (Canada ${code})`,
    notes: `Canadian recall; it does not by itself cover a vehicle sold elsewhere. Transport Canada lists it for ${[...models].toSorted().join(", ")}, model years ${sorted.join(", ")}. It names model lines and model years, not body codes.`,
    sources: [{ retrieved, title: "Transport Canada Vehicle Recalls Database (CSV)", url: file }],
    type: "issue",
    // Model years can bound one vehicle only: ranges of two vehicles' measures would all have to hold.
    when: others.length === 0 && dated(only) ? [{ from: sorted[0], of: `${only}/model-year`, to: sorted.at(-1) }] : [only, ...others],
  }
  writeFileSync(`${folder}/ca-${code}.json`, `${JSON.stringify(record, undefined, 2)}\n`)
  written += 1
}

console.log(`${String(found.size)} recalls listed, ${String(written)} recorded; ${String(unplaced)} rows for models or years with no record`)
